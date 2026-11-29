import { describe, expect, it } from "vitest";

import { presentGroups, roundTripKmPerWeek, weeklyKmByMode } from "@/lib/household";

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
    const empty = {
      adults: 0,
      children: 0,
      olderAdults: 0,
      pregnant: 0,
      respiratory: 0,
      pets: true,
    };
    expect(presentGroups(empty)).toEqual([]);
  });

  it("counts both legs of a trip on each day", () => {
    expect(roundTripKmPerWeek(12, 5)).toBe(120);
  });

  it("totals weekly kilometres per mode the household uses", () => {
    expect([...weeklyKmByMode(makeIntake().travel)]).toEqual([
      ["car-petrol", 120],
      ["two-wheeler", 30],
    ]);
  });

  it("adds trips that share a mode and skips trips set to none", () => {
    const travel = {
      ...makeIntake().travel,
      schoolRunMode: "car-petrol" as const,
      commuteMode: "none" as const,
    };
    expect([...weeklyKmByMode(travel)]).toEqual([["car-petrol", 30]]);
    const shared = { ...makeIntake().travel, schoolRunMode: "car-petrol" as const };
    expect(weeklyKmByMode(shared).get("car-petrol")).toBe(150);
  });
});
