import { describe, expect, it } from "vitest";

import { summarizeAir } from "@/lib/air/describe";
import { refineSuggestions } from "@/lib/suggestions";

import { makeAir, makeIntake } from "../fixtures";

describe("refineSuggestions", () => {
  it("suggests follow-ups that fit the household and the forecast", () => {
    expect(refineSuggestions(makeIntake(), summarizeAir(makeAir()))).toEqual([
      "I have to be outside between 19:00 and 21:00. How do I protect myself?",
      "We just bought one HEPA air purifier. Where should it go and when should it run?",
      "I can only leave the car at home two days a week.",
    ]);
  });

  it("falls back to general requests", () => {
    const intake = makeIntake();
    const quiet = {
      ...intake,
      home: { ...intake.home, purifiers: 1 },
      travel: { ...intake.travel, commuteMode: "metro" as const },
      household: { ...intake.household, children: 0 },
    };
    expect(refineSuggestions(quiet, { windows: null })).toEqual([
      "Give me a version that costs nothing.",
    ]);
  });
});
