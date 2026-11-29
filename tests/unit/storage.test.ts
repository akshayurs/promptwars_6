import { describe, expect, it, vi } from "vitest";

import { DAY_MS, STORAGE_KEY } from "@/lib/constants";
import { browserStorage, clearWorkspace, loadWorkspace, saveWorkspace } from "@/lib/storage";

import { makeWorkspace } from "../fixtures";

describe("workspace storage", () => {
  it("saves and loads a valid workspace", () => {
    expect(saveWorkspace(makeWorkspace(), window.localStorage)).toBe(true);
    expect(loadWorkspace(window.localStorage)).toEqual(makeWorkspace());
    expect(browserStorage()).toBe(window.localStorage);
  });

  it("discards corrupt or outdated data", () => {
    window.localStorage.setItem(STORAGE_KEY, "{not json");
    expect(loadWorkspace(window.localStorage)).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...makeWorkspace(), version: 0 }));
    expect(loadWorkspace(window.localStorage)).toBeNull();
  });

  it("copes with missing or blocked storage", () => {
    expect(loadWorkspace(null)).toBeNull();
    expect(saveWorkspace(makeWorkspace(), null)).toBe(false);
    const blocked = {
      getItem: vi.fn(() => {
        throw new Error("blocked");
      }),
      setItem: vi.fn(() => {
        throw new Error("full");
      }),
      removeItem: vi.fn(() => {
        throw new Error("blocked");
      }),
    } as unknown as Storage;
    expect(loadWorkspace(blocked)).toBeNull();
    expect(saveWorkspace(makeWorkspace(), blocked)).toBe(false);
    expect(() => {
      clearWorkspace(blocked);
    }).not.toThrow();
  });

  it("returns null when the browser refuses access to localStorage", () => {
    const getter = vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(browserStorage()).toBeNull();
    getter.mockRestore();
  });

  const NOW = Date.parse("2029-06-01T12:00:00.000Z");
  const clockAt = (ms: number) => () => new Date(ms);
  const savedBefore = (ms: number) => ({
    ...makeWorkspace(),
    savedAt: new Date(NOW - ms).toISOString(),
  });

  it.each([
    ["29 days", 29 * DAY_MS, true],
    ["exactly 30 days", 30 * DAY_MS, true],
    ["30 days and 1 ms", 30 * DAY_MS + 1, false],
  ])("keeps a workspace saved %s ago only within the 30-day retention", (_age, ms, kept) => {
    saveWorkspace(savedBefore(ms), window.localStorage);
    expect(loadWorkspace(window.localStorage, clockAt(NOW)) !== null).toBe(kept);
    expect(window.localStorage.getItem(STORAGE_KEY) !== null).toBe(kept);
  });

  it("ages a workspace saved before savedAt existed by its air data", () => {
    saveWorkspace(makeWorkspace(), window.localStorage);
    const later = Date.parse(makeWorkspace().air.fetchedAt) + 31 * DAY_MS;
    expect(loadWorkspace(window.localStorage, clockAt(later))).toBeNull();
  });
});
