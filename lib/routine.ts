import { clockOf, peakDaytimePm25, pm25At, reductionPercent } from "@/lib/air/describe";
import type { HourlyAir } from "@/lib/schema/air";
import type { RoutineItem } from "@/lib/schema/plan";

export type Exposure = { pm25: number; peakPm25: number; lessThanPeakPercent: number };

/**
 * Forecast PM2.5 for an outdoor or commute item and how much cleaner that hour is than the day's
 * smokiest daytime hour; null for indoor items or hours outside the forecast.
 */
export const routineExposure = (
  item: Pick<RoutineItem, "time" | "setting">,
  hourly: readonly HourlyAir[],
): Exposure | null => {
  if (item.setting === "indoor") {
    return null;
  }
  const pm25 = pm25At(item.time, hourly);
  const peakPm25 = peakDaytimePm25(hourly);
  if (pm25 === null || peakPm25 === null) {
    return null;
  }
  return { pm25, peakPm25, lessThanPeakPercent: reductionPercent(pm25, peakPm25) };
};

/** Routine items in clock order. */
export const sortRoutine = <T extends Pick<RoutineItem, "time">>(items: readonly T[]): T[] =>
  [...items].sort((left, right) => left.time.localeCompare(right.time));

export type ScheduledItem<T> = { item: T; tomorrow: boolean };

/**
 * The next 24 hours in the order they happen: items from the current local hour onward first, then
 * earlier clock times, which fall on the following day.
 */
export const orderFromNow = <T extends Pick<RoutineItem, "time">>(
  items: readonly T[],
  localNow: string,
): Array<ScheduledItem<T>> => {
  const hour = clockOf(localNow).slice(0, 2);
  const sorted = sortRoutine(items);
  const upcoming = sorted.filter((item) => item.time.slice(0, 2) >= hour);
  const nextDay = sorted.filter((item) => item.time.slice(0, 2) < hour);
  return [
    ...upcoming.map((item) => ({ item, tomorrow: false })),
    ...nextDay.map((item) => ({ item, tomorrow: true })),
  ];
};
