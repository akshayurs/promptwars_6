import { LIMITS } from "@/lib/constants";
import { FIELD_PATHS, type EditableKey } from "@/lib/intakeForm";
import { GROUP_LABELS } from "@/lib/labels";

/** Visible label of every intake control; the error summary names fields with the same words. */
export const FIELD_LABELS: Record<EditableKey | "place", string> = {
  place: "Town or city",
  ...GROUP_LABELS,
  pets: "We have pets",
  homeType: "Home type",
  rooms: "Rooms (bedrooms and living rooms)",
  purifiers: "Air purifiers you own",
  heating: "Main heating in winter",
  cookingFuel: "Main cooking fuel",
  commuteMode: "Work or college commute",
  commuteKm: "Commute, one way (km)",
  commuteDays: "Commute days a week",
  schoolRunMode: "School run",
  schoolRunKm: "School run, one way (km)",
  schoolRunDays: "School days a week",
  exerciseTime: "Usual outdoor exercise",
  notes: "Concerns or constraints (optional)",
};

const wholeNumber = (min: number, max: number): string =>
  `Whole number, ${String(min)} to ${String(max)}.`;
const PEOPLE = wholeNumber(0, LIMITS.maxPeoplePerGroup);
const DAYS = wholeNumber(1, LIMITS.daysPerWeek);

/** The accepted range of every numeric field, stated before anyone types (the schema enforces it). */
export const FIELD_HINTS: Partial<Record<EditableKey, string>> = {
  adults: PEOPLE,
  children: PEOPLE,
  olderAdults: PEOPLE,
  pregnant: wholeNumber(0, LIMITS.maxPregnant),
  respiratory: PEOPLE,
  rooms: wholeNumber(1, LIMITS.maxRooms),
  purifiers: wholeNumber(0, LIMITS.maxPurifiers),
  commuteKm: `Up to ${String(LIMITS.maxCommuteKm)} km.`,
  commuteDays: DAYS,
  schoolRunKm: `Up to ${String(LIMITS.maxSchoolRunKm)} km.`,
  schoolRunDays: DAYS,
};

const LABEL_BY_PATH = new Map<string, string>([
  ["place", FIELD_LABELS.place],
  ...(Object.entries(FIELD_PATHS) as Array<[EditableKey, string]>).map(
    ([key, path]): [string, string] => [path, FIELD_LABELS[key]],
  ),
]);

/** The label of the field an issue path points at, or null for paths no control edits. */
export const labelForPath = (path: string): string | null => LABEL_BY_PATH.get(path) ?? null;
