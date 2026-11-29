import { EMISSION_FACTORS } from "@/lib/emissionFactors";
import { WEEKS_PER_YEAR } from "@/lib/constants";
import type { Swap } from "@/lib/schema/plan";

export type SwapImpact =
  | { kind: "calculated"; kgCo2ePerWeek: number; basis: string }
  | { kind: "estimated"; kgCo2ePerWeek: number; basis: string }
  | { kind: "none" };

const oneDecimal = (value: number): number => Math.round(value * 10) / 10;

/**
 * CO2e a swap avoids each week: calculated from the factor table for transport swaps, the model's
 * stated estimate otherwise. Negative savings are reported as they are, never hidden.
 */
export const swapImpact = (swap: Swap): SwapImpact => {
  if (swap.transport !== undefined) {
    const { fromMode, toMode, kmPerWeek } = swap.transport;
    const from = EMISSION_FACTORS[fromMode];
    const to = EMISSION_FACTORS[toMode];
    return {
      kind: "calculated",
      kgCo2ePerWeek: oneDecimal((from.kgCo2ePerKm - to.kgCo2ePerKm) * kmPerWeek),
      basis: `${String(kmPerWeek)} km a week: ${from.label} ${String(from.kgCo2ePerKm)} → ${to.label} ${String(to.kgCo2ePerKm)} kg CO2e/km`,
    };
  }
  if (swap.estimatedKgCo2ePerWeek !== undefined) {
    return {
      kind: "estimated",
      kgCo2ePerWeek: oneDecimal(swap.estimatedKgCo2ePerWeek),
      basis: swap.estimateBasis ?? "Model estimate",
    };
  }
  return { kind: "none" };
};

export type CommitmentTally = {
  calculatedKgPerWeek: number;
  estimatedKgPerWeek: number;
  totalKgPerYear: number;
  petrolCarKmAvoidedPerYear: number;
  committedCount: number;
};

/** Weekly and yearly CO2e avoided by the swaps the household commits to. */
export const tallyCommitments = (
  swaps: readonly Swap[],
  committed: ReadonlySet<string>,
): CommitmentTally => {
  const chosen = swaps.filter((swap) => committed.has(swap.id)).map(swapImpact);
  const sum = (kind: "calculated" | "estimated"): number =>
    oneDecimal(
      chosen.reduce(
        (total, impact) => total + (impact.kind === kind ? impact.kgCo2ePerWeek : 0),
        0,
      ),
    );
  const calculatedKgPerWeek = sum("calculated");
  const estimatedKgPerWeek = sum("estimated");
  const totalKgPerYear = Math.round((calculatedKgPerWeek + estimatedKgPerWeek) * WEEKS_PER_YEAR);
  return {
    calculatedKgPerWeek,
    estimatedKgPerWeek,
    totalKgPerYear,
    petrolCarKmAvoidedPerYear: Math.round(
      totalKgPerYear / EMISSION_FACTORS["car-petrol"].kgCo2ePerKm,
    ),
    committedCount: committed.size,
  };
};
