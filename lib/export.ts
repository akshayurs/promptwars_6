import type { StoredWorkspace } from "@/lib/schema/workspace";

const UNSAFE_FILENAME = /[^a-z0-9]+/gu;
const MAX_SLUG = 40;

/** Download name for an exported plan: a slug of the place plus the forecast date. */
export const exportFileName = ({ intake, air }: StoredWorkspace): string => {
  const slug = intake.place.label
    .toLowerCase()
    .replace(UNSAFE_FILENAME, "-")
    .slice(0, MAX_SLUG)
    .replace(/^-|-$/gu, "");
  return `clearair-${slug || "plan"}-${air.current.time.slice(0, 10)}.json`;
};

/** The workspace as pretty-printed JSON. */
export const exportJson = (workspace: StoredWorkspace): string =>
  JSON.stringify(workspace, null, 2);

/** Saves text as a file through a temporary object URL, revoked right after the click. */
export const downloadText = (text: string, fileName: string): void => {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
};
