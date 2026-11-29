import { DAY_MS, STORAGE_KEY } from "@/lib/constants";
import { systemClock, type Clock } from "@/lib/dates";
import { StoredWorkspaceSchema, type StoredWorkspace } from "@/lib/schema/workspace";

// Retention for a plan nobody has touched: older workspaces are deleted when the app next loads.
// Kept beside its only use; lib/constants.ts holds the shared tunables.
const MAX_AGE_DAYS = 30;

/** A workspace last saved more than the retention period before `now` (legacy ones use air time). */
const isExpired = (workspace: StoredWorkspace, now: number): boolean =>
  now - Date.parse(workspace.savedAt ?? workspace.air.fetchedAt) > MAX_AGE_DAYS * DAY_MS;

// Storage access throws (e.g. SecurityError) when the browser blocks site data.
const attempt = <T>(action: () => T, fallback: T): T => {
  try {
    return action();
  } catch {
    return fallback;
  }
};

/** localStorage, or null on the server or when the browser blocks site data. */
export const browserStorage = (): Storage | null =>
  typeof window === "undefined" ? null : attempt(() => window.localStorage, null);

/** Removes the saved workspace; storage failures are ignored. */
export const clearWorkspace = (storage: Storage | null = browserStorage()): void => {
  attempt(() => {
    storage?.removeItem(STORAGE_KEY);
  }, undefined);
};

/** The saved workspace if it is present, valid and recent; anything else is cleared. */
export const loadWorkspace = (
  storage: Storage | null = browserStorage(),
  clock: Clock = systemClock,
): StoredWorkspace | null => {
  if (!storage) {
    return null;
  }
  const raw = attempt(() => storage.getItem(STORAGE_KEY), null);
  if (raw === null) {
    return null;
  }
  const parsed = attempt(() => StoredWorkspaceSchema.safeParse(JSON.parse(raw)), null);
  if (parsed?.success && !isExpired(parsed.data, clock().getTime())) {
    return parsed.data;
  }
  clearWorkspace(storage);
  return null;
};

/** Saves the workspace; returns false when storage is unavailable or full. */
export const saveWorkspace = (
  workspace: StoredWorkspace,
  storage: Storage | null = browserStorage(),
): boolean => {
  if (!storage) {
    return false;
  }
  return attempt(() => {
    storage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    return true;
  }, false);
};
