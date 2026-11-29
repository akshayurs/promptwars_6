/**
 * Helpers for the place-local "YYYY-MM-DDTHH:MM" timestamps Open-Meteo returns with timezone=auto.
 * Offsets follow that fixed format, so plain slicing is exact.
 */
const DAY_END = 10;
const HOUR_START = 11;
const HOUR_END = 13;
const CLOCK_END = 16;

/** YYYY-MM-DD part of a local timestamp. */
export const localDay = (localTime: string): string => localTime.slice(0, DAY_END);

/** HH:MM part of a local timestamp. */
export const clockOf = (localTime: string): string => localTime.slice(HOUR_START, CLOCK_END);

/** Hour of day (0–23) of a local timestamp. */
export const hourOf = (localTime: string): number => Number(localTime.slice(HOUR_START, HOUR_END));

/** Hour of day (0–23) of an HH:MM clock time. */
export const hourOfClock = (clock: string): number => Number(clock.slice(0, 2));

/** "HH:00" for an hour of day. */
export const clockAtHour = (hour: number): string => `${String(hour).padStart(2, "0")}:00`;

/** A start–end range as shown to people and the model. */
export const formatRange = (start: string, end: string): string => `${start}–${end}`;
