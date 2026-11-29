import { EMISSION_FACTORS, type EmissionFactor } from "@/lib/emissionFactors";
import { WEEKS_PER_YEAR } from "@/lib/constants";
import { oneDecimal } from "@/lib/math";
import type { Swap } from "@/lib/schema/plan";

export type SwapImpact =
  | {
      kind: "calculated";
      kgCo2ePerWeek: number;
      basis: string;
      /** The old mode puts exhaust into the street and the new one does not. */
      removesLocalExhaust: boolean;
    }
  | { kind: "estimated"; kgCo2ePerWeek: number; basis: string }
  | { kind: "none" };

const factorText = (factor: EmissionFactor): string =>
  `${factor.label} ${String(factor.kgCo2ePerKm)} kg CO2e per ${factor.per}-km`;

const travellerText = (travellers: number): string =>
  travellers === 1 ? "1 traveller" : `${String(travellers)} travellers`;

/**
 * CO2e a swap avoids each week: calculated from the factor table for transport swaps, the model's
 * stated estimate otherwise. Vehicle factors are shared by everyone aboard; passenger factors
 * count each traveller. Negative savings are reported as they are, never hidden.
 */
export const swapImpact = (swap: Swap): SwapImpact => {
  if (swap.transport !== undefined) {
    const { fromMode, toMode, kmPerWeek, travellers = 1 } = swap.transport;
    const from = EMISSION_FACTORS[fromMode];
    const to = EMISSION_FACTORS[toMode];
    const weekly = (factor: EmissionFactor): number =>
      factor.kgCo2ePerKm * kmPerWeek * (factor.per === "passenger" ? travellers : 1);
    return {
      kind: "calculated",
      kgCo2ePerWeek: oneDecimal(weekly(from) - weekly(to)),
      basis: `${String(kmPerWeek)} km a week, ${travellerText(travellers)}: ${factorText(from)} → ${factorText(to)}`,
      removesLocalExhaust: from.localExhaust && !to.localExhaust,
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
  calculatedKgPerYear: number;
  estimatedKgPerYear: number;
  /** Petrol-car kilometres with the same CO2e as the calculated yearly figure. */
  petrolCarKmPerYear: number;
  committedCount: number;
};

type CountedKind = "calculated" | "estimated";

const weeklySum = (impacts: readonly SwapImpact[], kind: CountedKind): number =>
  oneDecimal(
    impacts.reduce((total, impact) => total + (impact.kind === kind ? impact.kgCo2ePerWeek : 0), 0),
  );

const perYear = (kgPerWeek: number): number => Math.round(kgPerWeek * WEEKS_PER_YEAR);

/**
 * CO2e change from the swaps the household commits to. Calculated and AI-estimated figures stay
 * separate, and a negative figure means the choices add emissions.
 */
export const tallyCommitments = (
  swaps: readonly Swap[],
  committed: ReadonlySet<string>,
): CommitmentTally => {
  const chosen = swaps.filter((swap) => committed.has(swap.id)).map(swapImpact);
  const calculatedKgPerWeek = weeklySum(chosen, "calculated");
  const estimatedKgPerWeek = weeklySum(chosen, "estimated");
  const calculatedKgPerYear = perYear(calculatedKgPerWeek);
  return {
    calculatedKgPerWeek,
    estimatedKgPerWeek,
    calculatedKgPerYear,
    estimatedKgPerYear: perYear(estimatedKgPerWeek),
    petrolCarKmPerYear: Math.round(
      Math.abs(calculatedKgPerYear) / EMISSION_FACTORS["car-petrol"].kgCo2ePerKm,
    ),
    committedCount: committed.size,
  };
};

/** Plain wording for a signed CO2e change: positive is avoided, negative is added. */
export const co2eChange = (kg: number): { amount: number; verb: "avoided" | "added" } => ({
  amount: Math.abs(kg),
  verb: kg < 0 ? "added" : "avoided",
});
