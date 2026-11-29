import { FORECAST, PERCENT, STAGNATION, WHO_GUIDELINES } from "@/lib/constants";
import type { AirSnapshot, CurrentAir, HourlyAir } from "@/lib/schema/air";

export type Pollutant = keyof typeof WHO_GUIDELINES;

export const POLLUTANT_LABELS: Record<Pollutant, string> = {
  pm25: "PM2.5 (fine particles)",
  pm10: "PM10 (coarse particles)",
  no2: "Nitrogen dioxide",
  o3: "Ozone",
  co: "Carbon monoxide",
};

const POLLUTANTS = Object.keys(WHO_GUIDELINES) as Pollutant[];

export type AirWindow = { start: string; end: string; averagePm25: number };

/** How many times the WHO guideline a concentration is, to one decimal. */
export const guidelineMultiple = (value: number, pollutant: Pollutant): number =>
  Math.round((value / WHO_GUIDELINES[pollutant]) * 10) / 10;

/** The pollutant furthest above its WHO guideline right now. */
export const dominantPollutant = (current: CurrentAir): Pollutant =>
  POLLUTANTS.reduce<Pollutant>(
    (worst, pollutant) =>
      current[pollutant] / WHO_GUIDELINES[pollutant] > current[worst] / WHO_GUIDELINES[worst]
        ? pollutant
        : worst,
    "pm25",
  );

/** Calm wind with a shallow mixing layer: winter inversion conditions that trap smog. */
export const isStagnant = ({ windKmh, boundaryLayerM }: CurrentAir): boolean =>
  windKmh !== null &&
  windKmh <= STAGNATION.maxWindKmh &&
  (boundaryLayerM === null || boundaryLayerM <= STAGNATION.maxBoundaryLayerM);

const hourOf = (localTime: string): number => Number(localTime.slice(11, 13));

/** HH:MM part of a local YYYY-MM-DDTHH:MM time. */
export const clockOf = (localTime: string): string => localTime.slice(11, 16);

const isActiveHour = (point: HourlyAir): boolean => {
  const hour = hourOf(point.time);
  return hour >= FORECAST.firstActiveHour && hour + FORECAST.windowHours <= FORECAST.lastActiveHour;
};

const average = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

const windowsOf = (hourly: readonly HourlyAir[]): AirWindow[] =>
  hourly.flatMap((point, index) => {
    const span = hourly.slice(index, index + FORECAST.windowHours);
    const last = span.at(-1);
    if (span.length < FORECAST.windowHours || last === undefined || !isActiveHour(point)) {
      return [];
    }
    const end = `${String(hourOf(last.time) + 1).padStart(2, "0")}:00`;
    const averagePm25 = Math.round(average(span.map((hour) => hour.pm25)));
    return [{ start: clockOf(point.time), end, averagePm25 }];
  });

/** Cleanest and smokiest daytime windows in the forecast, or null without enough daytime data. */
export const outdoorWindows = (
  hourly: readonly HourlyAir[],
): { cleanest: AirWindow; worst: AirWindow } | null => {
  const windows = windowsOf(hourly);
  const [first] = windows;
  if (first === undefined) {
    return null;
  }
  return windows.reduce(
    ({ cleanest, worst }, window) => ({
      cleanest: window.averagePm25 < cleanest.averagePm25 ? window : cleanest,
      worst: window.averagePm25 > worst.averagePm25 ? window : worst,
    }),
    { cleanest: first, worst: first },
  );
};

/** Forecast PM2.5 for the hour containing an HH:MM time, or null when the forecast lacks it. */
export const pm25At = (clock: string, hourly: readonly HourlyAir[]): number | null =>
  hourly.find((point) => clockOf(point.time).slice(0, 2) === clock.slice(0, 2))?.pm25 ?? null;

/** Highest daytime PM2.5 in the forecast, the reference for exposure comparisons. */
export const peakDaytimePm25 = (hourly: readonly HourlyAir[]): number | null => {
  const daytime = hourly.filter((point) => {
    const hour = hourOf(point.time);
    return hour >= FORECAST.firstActiveHour && hour < FORECAST.lastActiveHour;
  });
  return daytime.length === 0 ? null : Math.max(...daytime.map((point) => point.pm25));
};

/** Percentage less PM2.5 than a reference level, never negative. */
export const reductionPercent = (value: number, reference: number): number =>
  reference <= 0 ? 0 : Math.max(0, Math.round(((reference - value) / reference) * PERCENT));

export type AirSummary = {
  dominant: Pollutant;
  pm25Multiple: number;
  stagnant: boolean;
  windows: ReturnType<typeof outdoorWindows>;
};

/** Everything derived from a snapshot that the UI and the prompt both show. */
export const summarizeAir = (snapshot: AirSnapshot): AirSummary => ({
  dominant: dominantPollutant(snapshot.current),
  pm25Multiple: guidelineMultiple(snapshot.current.pm25, "pm25"),
  stagnant: isStagnant(snapshot.current),
  windows: outdoorWindows(snapshot.hourly),
});
