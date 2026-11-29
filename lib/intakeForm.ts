import type { CommuteMode, CookingFuel, HeatingSource, HomeType } from "@/lib/labels";
import type { ExerciseTime } from "@/lib/routine";
import type { Place } from "@/lib/schema/air";
import { IntakeSchema, type Intake } from "@/lib/schema/intake";

/** Problems keyed by field path ("household.adults"), from the form or the server. */
export type FieldIssues = Record<string, string>;

/** Raw form state: numbers stay as typed text until validation. */
export type IntakeFormValues = {
  place: Place | null;
  adults: string;
  children: string;
  olderAdults: string;
  pregnant: string;
  respiratory: string;
  pets: boolean;
  homeType: HomeType;
  rooms: string;
  purifiers: string;
  heating: HeatingSource;
  cookingFuel: CookingFuel;
  commuteMode: CommuteMode;
  commuteKm: string;
  commuteDays: string;
  schoolRunMode: CommuteMode;
  schoolRunKm: string;
  schoolRunDays: string;
  exerciseTime: ExerciseTime;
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

const PLACE_REQUIRED = "Choose your town or use your current location";
// Stands in for a missing place so every other field is still checked in the same pass.
const NO_PLACE: Place = { label: "No place chosen", latitude: 0, longitude: 0 };

/**
 * Validates the form with the same schema the server applies; errors are keyed by field path and
 * all of them, the place included, are reported at once.
 */
export const validateIntake = (values: IntakeFormValues): IntakeValidation => {
  const parsed = IntakeSchema.safeParse(toCandidate(values, values.place ?? NO_PLACE));
  const errors: FieldIssues = values.place === null ? { place: PLACE_REQUIRED } : {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors[issue.path.map(String).join(".")] ??= issue.message;
    }
  }
  return parsed.success && values.place !== null
    ? { ok: true, intake: parsed.data }
    : { ok: false, errors };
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
