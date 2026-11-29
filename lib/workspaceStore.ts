import { STORAGE_KEY } from "@/lib/constants";
import { browserStorage, clearWorkspace, loadWorkspace, saveWorkspace } from "@/lib/storage";
import { workspaceReducer, type WorkspaceAction, type WorkspaceState } from "@/lib/workspace";

export type WorkspaceSnapshot =
  | { status: "loading"; workspace: null; saveFailed: false }
  | { status: "ready"; workspace: WorkspaceState; saveFailed: boolean };

export type WorkspaceStore = {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => WorkspaceSnapshot;
  getServerSnapshot: () => WorkspaceSnapshot;
  dispatch: (action: WorkspaceAction) => void;
};

type ReadySnapshot = Extract<WorkspaceSnapshot, { status: "ready" }>;

const LOADING: WorkspaceSnapshot = { status: "loading", workspace: null, saveFailed: false };

const persist = (workspace: WorkspaceState, storage: Storage | null): boolean => {
  if (workspace === null) {
    clearWorkspace(storage);
    return true;
  }
  return saveWorkspace(workspace, storage);
};

/**
 * External store for `useSyncExternalStore`: loads the saved workspace lazily, writes every change
 * through to storage, reports writes the browser refused and follows changes made in other tabs.
 */
export const createWorkspaceStore = (storage: () => Storage | null): WorkspaceStore => {
  let snapshot: ReadySnapshot | null = null;
  const listeners = new Set<() => void>();

  const current = (): ReadySnapshot => {
    snapshot ??= { status: "ready", workspace: loadWorkspace(storage()), saveFailed: false };
    return snapshot;
  };
  const notify = (): void => {
    listeners.forEach((listener) => {
      listener();
    });
  };

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      // Another tab wrote or cleared the workspace: its copy wins.
      const onStorage = (event: StorageEvent): void => {
        if (event.key === STORAGE_KEY || event.key === null) {
          snapshot = null;
          listener();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", onStorage);
      };
    },
    getSnapshot: current,
    getServerSnapshot: () => LOADING,
    dispatch: (action) => {
      const before = current();
      const workspace = workspaceReducer(before.workspace, action);
      if (workspace === before.workspace) {
        return;
      }
      snapshot = { status: "ready", workspace, saveFailed: !persist(workspace, storage()) };
      notify();
    },
  };
};

/** The browser's workspace store, backed by localStorage. */
export const workspaceStore: WorkspaceStore = createWorkspaceStore(browserStorage);
