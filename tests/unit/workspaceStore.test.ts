import { describe, expect, it, vi } from "vitest";

import { STORAGE_KEY } from "@/lib/constants";
import { createWorkspaceStore } from "@/lib/workspaceStore";

import { makeIntake, makeResponse, makeWorkspace } from "../fixtures";

const start = { type: "start", intake: makeIntake(), response: makeResponse() } as const;

describe("createWorkspaceStore", () => {
  it("loads lazily, persists changes and notifies subscribers", () => {
    const store = createWorkspaceStore(() => window.localStorage);
    expect(store.getServerSnapshot()).toEqual({
      status: "loading",
      workspace: null,
      saveFailed: false,
    });
    expect(store.getSnapshot()).toEqual({ status: "ready", workspace: null, saveFailed: false });
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.dispatch(start);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null")).toMatchObject({
      version: 1,
    });
    store.dispatch({ type: "toggleCommitment", id: "unknown" });
    expect(listener).toHaveBeenCalledTimes(1);
    store.dispatch({ type: "clear" });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    unsubscribe();
    store.dispatch(start);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("reports a write the browser refused", () => {
    const refusing = {
      getItem: () => null,
      setItem: () => {
        throw new Error("full");
      },
      removeItem: () => undefined,
    } as unknown as Storage;
    const store = createWorkspaceStore(() => refusing);
    store.dispatch(start);
    expect(store.getSnapshot().saveFailed).toBe(true);
  });

  it("reloads when another tab changes the workspace", () => {
    const store = createWorkspaceStore(() => window.localStorage);
    const listener = vi.fn();
    store.subscribe(listener);
    expect(store.getSnapshot().workspace).toBeNull();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeWorkspace()));
    window.dispatchEvent(new StorageEvent("storage", { key: "other-key" }));
    expect(listener).not.toHaveBeenCalled();
    window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().workspace).toEqual(makeWorkspace());
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("stamps every saved change with the time it was saved", () => {
    const clock = (): Date => new Date("2029-06-02T08:00:00.000Z");
    const store = createWorkspaceStore(() => window.localStorage, clock);
    store.dispatch(start);
    expect(store.getSnapshot().workspace?.savedAt).toBe("2029-06-02T08:00:00.000Z");
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null")).toMatchObject({
      savedAt: "2029-06-02T08:00:00.000Z",
    });
  });

  it("parses another tab's write once however many components subscribe", () => {
    const getItem = vi.spyOn(Storage.prototype, "getItem");
    const store = createWorkspaceStore(() => window.localStorage);
    const first = vi.fn(() => store.getSnapshot());
    const second = vi.fn(() => store.getSnapshot());
    const unsubscribeFirst = store.subscribe(first);
    const unsubscribeSecond = store.subscribe(second);
    getItem.mockClear();

    window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(getItem).toHaveBeenCalledTimes(1);
    unsubscribeFirst();
    unsubscribeSecond();
    window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
    expect(first).toHaveBeenCalledTimes(1);
  });
});
