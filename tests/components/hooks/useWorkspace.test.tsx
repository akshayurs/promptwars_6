import { act, renderHook } from "@testing-library/react";

import { useWorkspace } from "@/components/useWorkspace";
import { STORAGE_KEY } from "@/lib/constants";
import { createWorkspaceStore } from "@/lib/workspaceStore";

import { makeWorkspace } from "../fixtures";

const makeStore = () => createWorkspaceStore(() => window.localStorage);

describe("useWorkspace", () => {
  it("starts empty and ready when nothing is saved", () => {
    const { result } = renderHook(() => useWorkspace(makeStore()));

    expect(result.current.status).toBe("ready");
    expect(result.current.workspace).toBeNull();
  });

  it("loads a saved workspace from storage", () => {
    const saved = makeWorkspace();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));

    const { result } = renderHook(() => useWorkspace(makeStore()));

    expect(result.current.workspace).toEqual(saved);
  });

  it("re-renders with new state when an action is dispatched", () => {
    const { result } = renderHook(() => useWorkspace(makeStore()));
    const { intake, plan, air } = makeWorkspace();

    act(() => {
      result.current.dispatch({ type: "start", intake, response: { plan, air } });
    });

    expect(result.current.workspace?.plan.headline).toBe(plan.headline);
    expect(result.current.saveFailed).toBe(false);
  });

  it("follows a workspace saved by another tab", () => {
    const { result } = renderHook(() => useWorkspace(makeStore()));
    expect(result.current.workspace).toBeNull();

    act(() => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeWorkspace()));
      window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
    });

    expect(result.current.workspace).not.toBeNull();
  });
});
