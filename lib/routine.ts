import { peakDaytimePm25, pm25At, reductionPercent } from "@/lib/air/describe";
import { EXERCISE_HOURS, type EXERCISE_TIMES } from "@/lib/constants";
import { EXERCISE_SLOT_NAMES } from "@/lib/labels";
import { clockOf, hourOf } from "@/lib/localTime";
import type { HourlyAir } from "@/lib/schema/air";
import type { RoutineItem } from "@/lib/schema/plan";

export type ExerciseTime = (typeof EXERCISE_TIMES)[number];

export type Exposure = {
  pm25: number;
  /** What the hour is compared with: the household's usual outdoor time, else the daily peak. */
  reference: { pm25: number; label: string };
  lessPercent: number;
};

const slotAverage = (
  hourly: readonly HourlyAir[],
  [start, end]: readonly [number, number],
): number | null => {
  const inSlot = hourly.filter((point) => hourOf(point.time) >= start && hourOf(point.time) < end);
  return inSlot.length === 0
    ? null
    : Math.round(inSlot.reduce((sum, point) => sum + point.pm25, 0) / inSlot.length);
};

const referenceFor = (
  hourly: readonly HourlyAir[],
  exerciseTime: ExerciseTime,
): Exposure["reference"] | null => {
  if (exerciseTime !== "none") {
    const usual = slotAverage(hourly, EXERCISE_HOURS[exerciseTime]);
    if (usual !== null) {
      return { pm25: usual, label: `your usual ${EXERCISE_SLOT_NAMES[exerciseTime]} outing` };
    }
  }
  const peak = peakDaytimePm25(hourly);
  return peak === null ? null : { pm25: peak, label: "the day's smokiest hour" };
};

/**
 * Forecast PM2.5 for an outdoor or commute item, compared with the household's usual outdoor time
 * (or the day's smokiest hour when it has none); null for indoor items or hours outside the forecast.
 */
export const routineExposure = (
  item: Pick<RoutineItem, "time" | "setting">,
  { hourly, exerciseTime }: { hourly: readonly HourlyAir[]; exerciseTime: ExerciseTime },
): Exposure | null => {
  if (item.setting === "indoor") {
    return null;
  }
  const pm25 = pm25At(item.time, hourly);
  const reference = referenceFor(hourly, exerciseTime);
  if (pm25 === null || reference === null) {
    return null;
  }
  return { pm25, reference, lessPercent: reductionPercent(pm25, reference.pm25) };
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
