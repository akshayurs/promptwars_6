import { MINUTE_MS } from "@/lib/constants";

const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;

/** Air data older than this many minutes is flagged as stale (UI-only threshold, used here). */
export const STALE_AFTER_MINUTES = 60;

/** Whole minutes from an ISO time to now; never negative, even with a skewed device clock. */
export const minutesSince = (iso: string, now: number): number =>
  Math.max(0, Math.floor((now - Date.parse(iso)) / MINUTE_MS));

const unit = (count: number, singular: string): string =>
  `${String(count)} ${singular}${count === 1 ? "" : "s"}`;

/** "just now", "12 min ago", "3 hours ago" or "2 days ago". */
export const ageText = (iso: string, now: number): string => {
  const minutes = minutesSince(iso, now);
  if (minutes < 1) {
    return "just now";
  }
  if (minutes < MINUTES_PER_HOUR) {
    return `${String(minutes)} min ago`;
  }
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  return hours < HOURS_PER_DAY
    ? `${unit(hours, "hour")} ago`
    : `${unit(Math.floor(hours / HOURS_PER_DAY), "day")} ago`;
};
