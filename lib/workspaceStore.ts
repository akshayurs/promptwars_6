import { STORAGE_KEY } from "@/lib/constants";
import { systemClock, type Clock } from "@/lib/dates";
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

const stamped = (workspace: WorkspaceState, now: Date): WorkspaceState =>
  workspace === null ? null : { ...workspace, savedAt: now.toISOString() };

/**
 * External store for `useSyncExternalStore`: loads the saved workspace lazily, writes every change
 * through to storage with the time it was saved, reports writes the browser refused and follows
 * changes made in other tabs.
 *
 * @internal The app uses the `workspaceStore` singleton; tests build stores over fake storage.
 */
export const createWorkspaceStore = (
  storage: () => Storage | null,
  clock: Clock = systemClock,
): WorkspaceStore => {
  let snapshot: ReadySnapshot | null = null;
  const listeners = new Set<() => void>();
  const current = (): ReadySnapshot => {
    snapshot ??= {
      status: "ready",
      workspace: loadWorkspace(storage(), clock),
      saveFailed: false,
    };
    return snapshot;
  };
  const notify = (): void => {
    listeners.forEach((listener) => {
      listener();
    });
  };
  // One window listener for the whole store: another tab's write is parsed once, then every
  // subscriber is told, whatever their number.
  const onStorage = (event: StorageEvent): void => {
    if (event.key === STORAGE_KEY || event.key === null) {
      snapshot = null;
      notify();
    }
  };

  return {
    subscribe: (listener) => {
      if (listeners.size === 0) {
        window.addEventListener("storage", onStorage);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          window.removeEventListener("storage", onStorage);
        }
      };
    },
    getSnapshot: current,
    getServerSnapshot: () => LOADING,
    dispatch: (action) => {
      const before = current();
      const next = workspaceReducer(before.workspace, action);
      if (next === before.workspace) {
        return;
      }
      const workspace = stamped(next, clock());
      snapshot = { status: "ready", workspace, saveFailed: !persist(workspace, storage()) };
      notify();
    },
  };
};

/** The browser's workspace store, backed by localStorage. */
export const workspaceStore: WorkspaceStore = createWorkspaceStore(browserStorage);
