import { describe, expect, it } from "vitest";

import { TRAVEL_MODES } from "@/lib/constants";
import { EMISSION_FACTORS } from "@/lib/emissionFactors";
import { swapImpact, tallyCommitments } from "@/lib/impact";
import type { Swap } from "@/lib/schema/plan";

import { makePlan } from "../fixtures";

const [transport, heating] = makePlan().swaps as [Swap, Swap];

describe("EMISSION_FACTORS", () => {
  it("covers every travel mode with a cited, non-negative factor", () => {
    for (const mode of TRAVEL_MODES) {
      expect(EMISSION_FACTORS[mode].kgCo2ePerKm).toBeGreaterThanOrEqual(0);
      expect(EMISSION_FACTORS[mode].source.length).toBeGreaterThan(0);
    }
  });
});

describe("swapImpact", () => {
  it("calculates transport savings from the factor table", () => {
    expect(swapImpact(transport)).toEqual({
      kind: "calculated",
      kgCo2ePerWeek: 9.7,
      basis: "72 km a week: Petrol car 0.164 → Metro or tram 0.029 kg CO2e/km",
    });
  });

  it("reports a swap to a dirtier mode as a negative saving", () => {
    const worse = {
      ...transport,
      transport: { fromMode: "walk", toMode: "car-diesel", kmPerWeek: 10 },
    } as const;
    expect(swapImpact(worse)).toMatchObject({ kind: "calculated", kgCo2ePerWeek: -1.7 });
  });

  it("passes through the model estimate with its basis", () => {
    expect(swapImpact(heating)).toEqual({
      kind: "estimated",
      kgCo2ePerWeek: 9,
      basis: "2 kg coal a night replaced by grid power.",
    });
  });

  const { id, category, current, alternative, why, exposureEffect } = heating;
  const plain: Swap = { id, category, current, alternative, why, exposureEffect };

  it("labels an estimate without a stated basis", () => {
    expect(swapImpact({ ...plain, estimatedKgCo2ePerWeek: 4 })).toMatchObject({
      basis: "Model estimate",
    });
  });

  it("has no figure when neither applies", () => {
    expect(swapImpact(plain)).toEqual({ kind: "none" });
  });
});

describe("tallyCommitments", () => {
  it("adds only committed swaps, keeping calculated and estimated apart", () => {
    const tally = tallyCommitments(
      [transport, heating],
      new Set([transport.id, heating.id, "hack-id"]),
    );
    expect(tally).toEqual({
      calculatedKgPerWeek: 9.7,
      estimatedKgPerWeek: 9,
      totalKgPerYear: 972,
      petrolCarKmAvoidedPerYear: 5927,
      committedCount: 3,
    });
  });

  it("is zero with no commitments", () => {
    expect(tallyCommitments([transport], new Set())).toMatchObject({
      totalKgPerYear: 0,
      committedCount: 0,
    });
  });
});
