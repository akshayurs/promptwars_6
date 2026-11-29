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
  commuteKm: "One way (km)",
  commuteDays: "Days a week",
  schoolRunMode: "School run",
  schoolRunKm: "School run, one way (km)",
  schoolRunDays: "School days a week",
  exerciseTime: "Usual outdoor exercise",
  notes: "Concerns or constraints (optional)",
};

const LABEL_BY_PATH = new Map<string, string>([
  ["place", FIELD_LABELS.place],
  ...(Object.entries(FIELD_PATHS) as Array<[EditableKey, string]>).map(
    ([key, path]): [string, string] => [path, FIELD_LABELS[key]],
  ),
]);

/** The label of the field an issue path points at, or null for paths no control edits. */
export const labelForPath = (path: string): string | null => LABEL_BY_PATH.get(path) ?? null;
