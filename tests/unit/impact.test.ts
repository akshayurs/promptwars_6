import { describe, expect, it } from "vitest";

import { TRAVEL_MODES } from "@/lib/constants";
import { EMISSION_FACTORS } from "@/lib/emissionFactors";
import { co2eChange, swapImpact, tallyCommitments } from "@/lib/impact";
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
      basis:
        "72 km a week, 1 traveller: Petrol car 0.164 kg CO2e per vehicle-km → Metro or tram 0.029 kg CO2e per passenger-km",
      removesLocalExhaust: true,
    });
  });

  it("shares a vehicle factor among travellers but counts each passenger on shared transport", () => {
    const schoolRun = {
      ...transport,
      transport: { fromMode: "car-petrol", toMode: "bus", kmPerWeek: 30, travellers: 2 },
    } as const;
    expect(swapImpact(schoolRun)).toMatchObject({
      kgCo2ePerWeek: -1.2,
      basis: expect.stringContaining("30 km a week, 2 travellers") as string,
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
  it("keeps calculated and AI-estimated figures apart and counts every commitment", () => {
    const tally = tallyCommitments(
      [transport, heating],
      new Set([transport.id, heating.id, "hack-id"]),
    );
    expect(tally).toEqual({
      calculatedKgPerWeek: 9.7,
      estimatedKgPerWeek: 9,
      calculatedKgPerYear: 504,
      estimatedKgPerYear: 468,
      petrolCarKmPerYear: 3073,
      committedCount: 3,
    });
  });

  it("keeps a net increase negative", () => {
    const worse = {
      ...transport,
      transport: { fromMode: "walk", toMode: "car-diesel", kmPerWeek: 10 },
    } as const;
    expect(tallyCommitments([worse], new Set([worse.id]))).toMatchObject({
      calculatedKgPerYear: -88,
      petrolCarKmPerYear: 537,
    });
  });

  it("is zero with no commitments", () => {
    expect(tallyCommitments([transport], new Set())).toMatchObject({
      calculatedKgPerYear: 0,
      committedCount: 0,
    });
  });
});

describe("co2eChange", () => {
  it("words a signed figure as avoided or added", () => {
    expect(co2eChange(12)).toEqual({ amount: 12, verb: "avoided" });
    expect(co2eChange(-3)).toEqual({ amount: 3, verb: "added" });
    expect(co2eChange(0)).toEqual({ amount: 0, verb: "avoided" });
  });
});
