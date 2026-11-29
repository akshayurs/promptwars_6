import type { HOUSEHOLD_GROUPS } from "@/lib/constants";
import type { TravelMode } from "@/lib/emissionFactors";
import type { Household, Intake } from "@/lib/schema/intake";

type Travel = Intake["travel"];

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

const TRIPS_PER_DAY = 2;

/** Kilometres a week for a trip made there and back on the given days. */
export const roundTripKmPerWeek = (oneWayKm: number, daysPerWeek: number): number =>
  oneWayKm * TRIPS_PER_DAY * daysPerWeek;

/** Weekly kilometres the household travels by each mode it actually uses. */
export const weeklyKmByMode = (travel: Travel): ReadonlyMap<TravelMode, number> => {
  const totals = new Map<TravelMode, number>();
  const trips = [
    { mode: travel.commuteMode, km: travel.commuteKm, days: travel.commuteDays },
    { mode: travel.schoolRunMode, km: travel.schoolRunKm, days: travel.schoolRunDays },
  ];
  for (const { mode, km, days } of trips) {
    if (mode !== "none") {
      totals.set(mode, (totals.get(mode) ?? 0) + roundTripKmPerWeek(km, days));
    }
  }
  return totals;
};
