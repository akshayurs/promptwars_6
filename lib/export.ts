import { summarizeAir } from "@/lib/air/describe";
import { aqiCategory } from "@/lib/aqi";
import { windowWhen } from "@/lib/labels";
import { localDay } from "@/lib/localTime";
import { orderFromNow } from "@/lib/routine";
import { APP_NAME } from "@/lib/messages";
import type { StoredWorkspace } from "@/lib/schema/workspace";

const UNSAFE_FILENAME = /[^a-z0-9]+/gu;
// Keeps download names short on every file system; only used here.
const MAX_SLUG = 40;

/** Download name for an exported plan: a slug of the place plus the forecast date. */
export const exportFileName = ({ intake, air }: StoredWorkspace): string => {
  const slug = intake.place.label
    .toLowerCase()
    .replace(UNSAFE_FILENAME, "-")
    .slice(0, MAX_SLUG)
    .replace(/^-|-$/gu, "");
  return `clearair-${slug || "plan"}-${localDay(air.current.time)}.json`;
};

/** The workspace as pretty-printed JSON. */
export const exportJson = (workspace: StoredWorkspace): string =>
  JSON.stringify(workspace, null, 2);

const airLines = ({ air }: StoredWorkspace): string[] => {
  const { windows } = summarizeAir(air);
  const now = `Air now: US AQI ${String(air.current.usAqi)} (${aqiCategory(air.current.usAqi).label}), PM2.5 ${String(air.current.pm25)} µg/m³.`;
  return windows === null
    ? [now]
    : [
        now,
        `Best time outdoors ${windowWhen(windows.cleanest, air.current.time)}; stay in ${windowWhen(windows.worst, air.current.time)}.`,
      ];
};

/** The plan as plain text to share with family or neighbours: air, the day and community actions. */
export const summaryText = (workspace: StoredWorkspace): string => {
  const { plan, air, intake } = workspace;
  return [
    `${APP_NAME} plan for ${intake.place.label}`,
    plan.headline,
    ...airLines(workspace),
    "",
    "Next 24 hours:",
    ...orderFromNow(plan.routine, air.current.time).map(
      ({ item, tomorrow }) =>
        `- ${item.time}${tomorrow ? " (tomorrow)" : ""} ${item.title}: ${item.action}`,
    ),
    "",
    "With neighbours:",
    ...plan.community.map((action) => `- ${action.title}: ${action.how}`),
  ].join("\n");
};

export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

// The share sheet rejects with a DOMException, which is not an Error subclass in every engine.
const isAbort = (error: unknown): boolean =>
  error instanceof DOMException && error.name === "AbortError";

/** Opens the device share sheet when the browser has one, otherwise copies the text. */
export const shareText = async (title: string, text: string): Promise<ShareOutcome> => {
  // Desktop browsers often lack the share sheet, whatever the DOM typings say.
  const { share } = navigator as Partial<Pick<Navigator, "share">>;
  try {
    if (share !== undefined) {
      await share.call(navigator, { title, text });
      return "shared";
    }
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch (error) {
    return isAbort(error) ? "cancelled" : "failed";
  }
};

/** Saves JSON text as a file through a temporary object URL, revoked right after the click. */
export const downloadJson = (text: string, fileName: string): void => {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
};
