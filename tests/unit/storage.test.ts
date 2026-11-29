import { describe, expect, it, vi } from "vitest";

import { STORAGE_KEY } from "@/lib/constants";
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
});
