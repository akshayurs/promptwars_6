import type { COOKING_FUELS, EXERCISE_TIMES, HEATING_SOURCES, HOME_TYPES } from "@/lib/constants";
import type { FieldIssues } from "@/lib/client";
import type { CommuteMode } from "@/lib/labels";
import type { Place } from "@/lib/schema/air";
import { IntakeSchema, type Intake } from "@/lib/schema/intake";

/** Raw form state: numbers stay as typed text until validation. */
export type IntakeFormValues = {
  place: Place | null;
  adults: string;
  children: string;
  olderAdults: string;
  pregnant: string;
  respiratory: string;
  pets: boolean;
  homeType: (typeof HOME_TYPES)[number];
  rooms: string;
  purifiers: string;
  heating: (typeof HEATING_SOURCES)[number];
  cookingFuel: (typeof COOKING_FUELS)[number];
  commuteMode: CommuteMode;
  commuteKm: string;
  commuteDays: string;
  schoolRunMode: CommuteMode;
  schoolRunKm: string;
  schoolRunDays: string;
  exerciseTime: (typeof EXERCISE_TIMES)[number];
  notes: string;
};

export const INITIAL_VALUES: IntakeFormValues = {
  place: null,
  adults: "1",
  children: "0",
  olderAdults: "0",
  pregnant: "0",
  respiratory: "0",
  pets: false,
  homeType: "apartment",
  rooms: "2",
  purifiers: "0",
  heating: "none",
  cookingFuel: "lpg",
  commuteMode: "none",
  commuteKm: "0",
  commuteDays: "0",
  schoolRunMode: "none",
  schoolRunKm: "0",
  schoolRunDays: "0",
  exerciseTime: "none",
  notes: "",
};

/** Form values for a saved intake, so a new plan starts from the household's last answers. */
export const valuesFromIntake = ({
  place,
  household,
  home,
  travel,
  notes,
}: Intake): IntakeFormValues => ({
  place,
  adults: String(household.adults),
  children: String(household.children),
  olderAdults: String(household.olderAdults),
  pregnant: String(household.pregnant),
  respiratory: String(household.respiratory),
  pets: household.pets,
  homeType: home.type,
  rooms: String(home.rooms),
  purifiers: String(home.purifiers),
  heating: home.heating,
  cookingFuel: home.cookingFuel,
  commuteMode: travel.commuteMode,
  commuteKm: String(travel.commuteKm),
  commuteDays: String(travel.commuteDays),
  schoolRunMode: travel.schoolRunMode,
  schoolRunKm: String(travel.schoolRunKm),
  schoolRunDays: String(travel.schoolRunDays),
  exerciseTime: travel.exerciseTime,
  notes,
});

/** Field paths as Zod reports them, mapped to the id of the control that edits them. */
export const fieldId = (path: string): string => `intake-${path.replaceAll(".", "-")}`;

const toNumber = (text: string): number => (text.trim() === "" ? Number.NaN : Number(text));

const toCandidate = (values: IntakeFormValues, place: Place): unknown => ({
  place,
  household: {
    adults: toNumber(values.adults),
    children: toNumber(values.children),
    olderAdults: toNumber(values.olderAdults),
    pregnant: toNumber(values.pregnant),
    respiratory: toNumber(values.respiratory),
    pets: values.pets,
  },
  home: {
    type: values.homeType,
    rooms: toNumber(values.rooms),
    purifiers: toNumber(values.purifiers),
    heating: values.heating,
    cookingFuel: values.cookingFuel,
  },
  travel: {
    commuteMode: values.commuteMode,
    commuteKm: values.commuteMode === "none" ? 0 : toNumber(values.commuteKm),
    commuteDays: values.commuteMode === "none" ? 0 : toNumber(values.commuteDays),
    schoolRunMode: values.schoolRunMode,
    schoolRunKm: values.schoolRunMode === "none" ? 0 : toNumber(values.schoolRunKm),
    schoolRunDays: values.schoolRunMode === "none" ? 0 : toNumber(values.schoolRunDays),
    exerciseTime: values.exerciseTime,
  },
  notes: values.notes,
});

export type IntakeValidation = { ok: true; intake: Intake } | { ok: false; errors: FieldIssues };

/** Validates the form with the same schema the server applies; errors are keyed by field path. */
export const validateIntake = (values: IntakeFormValues): IntakeValidation => {
  if (values.place === null) {
    return { ok: false, errors: { place: "Choose your town or use your current location" } };
  }
  const parsed = IntakeSchema.safeParse(toCandidate(values, values.place));
  if (parsed.success) {
    return { ok: true, intake: parsed.data };
  }
  const errors: FieldIssues = {};
  for (const issue of parsed.error.issues) {
    const path = issue.path.map(String).join(".");
    errors[path] ??= issue.message;
  }
  return { ok: false, errors };
};

export type EditableKey = Exclude<keyof IntakeFormValues, "place">;

/** Where each form value lands in the intake, so server and client errors find their field. */
export const FIELD_PATHS: Record<EditableKey, string> = {
  adults: "household.adults",
  children: "household.children",
  olderAdults: "household.olderAdults",
  pregnant: "household.pregnant",
  respiratory: "household.respiratory",
  pets: "household.pets",
  homeType: "home.type",
  rooms: "home.rooms",
  purifiers: "home.purifiers",
  heating: "home.heating",
  cookingFuel: "home.cookingFuel",
  commuteMode: "travel.commuteMode",
  commuteKm: "travel.commuteKm",
  commuteDays: "travel.commuteDays",
  schoolRunMode: "travel.schoolRunMode",
  schoolRunKm: "travel.schoolRunKm",
  schoolRunDays: "travel.schoolRunDays",
  exerciseTime: "travel.exerciseTime",
  notes: "notes",
};
