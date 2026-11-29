import type { HOUSEHOLD_GROUPS } from "@/lib/constants";
import type { Household } from "@/lib/schema/intake";

export type HouseholdGroup = (typeof HOUSEHOLD_GROUPS)[number];

const GROUP_ORDER: readonly HouseholdGroup[] = [
  "children",
  "olderAdults",
  "pregnant",
  "respiratory",
  "adults",
];

/** Groups with at least one member, most vulnerable first. */
export const presentGroups = (household: Household): HouseholdGroup[] =>
  GROUP_ORDER.filter((group) => household[group] > 0);

/** Total number of people in the household. */
export const householdSize = ({ adults, children, olderAdults }: Household): number =>
  adults + children + olderAdults;
