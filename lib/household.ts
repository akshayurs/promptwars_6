import type { HOUSEHOLD_GROUPS } from "@/lib/constants";
import type { TravelMode } from "@/lib/emissionFactors";
import type { Household, Intake } from "@/lib/schema/intake";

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

export type WeeklyTrip = { km: number; travellers: number };

const ONE_ESCORT = 1;

/**
 * People making the school run together: one adult escort plus the household's children under 12,
 * or one child when none are listed (older pupils still travel).
 */
const schoolRunTravellers = (household: Household): number =>
  ONE_ESCORT + Math.max(1, household.children);

const addTrip = (totals: Map<TravelMode, WeeklyTrip>, mode: TravelMode, trip: WeeklyTrip): void => {
  const existing = totals.get(mode);
  if (existing === undefined) {
    totals.set(mode, trip);
    return;
  }
  const km = existing.km + trip.km;
  const travellers =
    km === 0
      ? existing.travellers
      : (existing.km * existing.travellers + trip.km * trip.travellers) / km;
  totals.set(mode, { km, travellers: Math.round(travellers * 10) / 10 });
};

/** Weekly kilometres, and how many people travel together, for each mode the household uses. */
export const weeklyTripsByMode = ({
  travel,
  household,
}: Intake): ReadonlyMap<TravelMode, WeeklyTrip> => {
  const totals = new Map<TravelMode, WeeklyTrip>();
  const trips = [
    { mode: travel.commuteMode, km: travel.commuteKm, days: travel.commuteDays, travellers: 1 },
    {
      mode: travel.schoolRunMode,
      km: travel.schoolRunKm,
      days: travel.schoolRunDays,
      travellers: schoolRunTravellers(household),
    },
  ];
  for (const { mode, km, days, travellers } of trips) {
    if (mode !== "none") {
      addTrip(totals, mode, { km: roundTripKmPerWeek(km, days), travellers });
    }
  }
  return totals;
};
