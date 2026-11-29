import {
  COMMUTE_MODES,
  type COOKING_FUELS,
  type EXERCISE_TIMES,
  type HEATING_SOURCES,
  type HOME_TYPES,
  type HOUSEHOLD_GROUPS,
} from "@/lib/constants";
import { windowRange, type AirWindow } from "@/lib/air/describe";
import { EMISSION_FACTORS } from "@/lib/emissionFactors";
import { hourOf, hourOfClock } from "@/lib/localTime";

type Labels<T extends readonly string[]> = Record<T[number], string>;

export type CommuteMode = (typeof COMMUTE_MODES)[number];
export type HomeType = (typeof HOME_TYPES)[number];
export type HeatingSource = (typeof HEATING_SOURCES)[number];
export type CookingFuel = (typeof COOKING_FUELS)[number];

/** Display name of a trip mode; "none" means the household makes no such trip. */
export const commuteModeLabel = (mode: CommuteMode): string =>
  mode === "none" ? "No regular trip" : EMISSION_FACTORS[mode].label;

export const COMMUTE_MODE_OPTIONS: ReadonlyArray<{ value: CommuteMode; label: string }> =
  COMMUTE_MODES.map((value) => ({ value, label: commuteModeLabel(value) }));

export const HOME_TYPE_LABELS: Labels<typeof HOME_TYPES> = {
  apartment: "Apartment or flat",
  house: "Independent house",
};

export const HEATING_LABELS: Labels<typeof HEATING_SOURCES> = {
  none: "No heating",
  electric: "Electric heater or heat pump",
  gas: "Gas heater",
  wood: "Wood fire or stove",
  coal: "Coal or charcoal (angithi)",
  kerosene: "Kerosene heater",
};

export const COOKING_LABELS: Labels<typeof COOKING_FUELS> = {
  lpg: "LPG cylinder",
  "piped-gas": "Piped natural gas",
  electric: "Induction or electric",
  biomass: "Wood, dung or crop residue (chulha)",
  kerosene: "Kerosene stove",
};

export const EXERCISE_LABELS: Labels<typeof EXERCISE_TIMES> = {
  none: "No regular outdoor exercise",
  "early-morning": "Early morning (before 8)",
  morning: "Morning (8 to 12)",
  afternoon: "Afternoon (12 to 5)",
  evening: "Evening (after 5)",
};

/** How the usual exercise slot reads inside a sentence. */
export const EXERCISE_SLOT_NAMES: Record<
  Exclude<(typeof EXERCISE_TIMES)[number], "none">,
  string
> = {
  "early-morning": "early-morning",
  morning: "morning",
  afternoon: "afternoon",
  evening: "evening",
};

export const GROUP_LABELS: Labels<typeof HOUSEHOLD_GROUPS> = {
  adults: "Adults",
  children: "Children under 12",
  olderAdults: "Adults 65 and over",
  pregnant: "Pregnant members",
  respiratory: "People with asthma, COPD or heart conditions",
};

/** Select options for a label map, in declaration order. */
export const optionsOf = <K extends string>(
  labels: Record<K, string>,
): Array<{ value: K; label: string }> =>
  (Object.entries(labels) as Array<[K, string]>).map(([value, label]) => ({ value, label }));

/**
 * "13:00–15:00", with " tomorrow" when the window starts before the current local hour: the
 * forecast runs 24 hours from now, so an earlier clock time falls on the next day.
 */
export const windowWhen = (window: AirWindow, localNow: string): string =>
  `${windowRange(window)}${hourOfClock(window.start) < hourOf(localNow) ? " tomorrow" : ""}`;
