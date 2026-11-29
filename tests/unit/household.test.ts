import { describe, expect, it } from "vitest";

import { householdSize, presentGroups } from "@/lib/household";

import { makeIntake } from "../fixtures";

describe("household helpers", () => {
  it("lists present groups, most vulnerable first", () => {
    expect(presentGroups(makeIntake().household)).toEqual([
      "children",
      "olderAdults",
      "respiratory",
      "adults",
    ]);
  });

  it("returns no groups for an empty household", () => {
    expect(
      presentGroups({
        adults: 0,
        children: 0,
        olderAdults: 0,
        pregnant: 0,
        respiratory: 0,
        pets: true,
      }),
    ).toEqual([]);
  });

  it("counts people, not conditions", () => {
    expect(householdSize(makeIntake().household)).toBe(4);
  });
});
