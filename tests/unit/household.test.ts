import { describe, expect, it } from "vitest";

import { presentGroups, roundTripKmPerWeek, weeklyTripsByMode } from "@/lib/household";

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

  it("totals weekly kilometres and travellers per mode the household uses", () => {
    expect([...weeklyTripsByMode(makeIntake())]).toEqual([
      ["car-petrol", { km: 120, travellers: 1 }],
      ["two-wheeler", { km: 30, travellers: 2 }],
    ]);
  });

  it("counts an escort plus the children on the school run, or one child when none are listed", () => {
    const intake = makeIntake();
    const withChildren = (children: number) =>
      weeklyTripsByMode({ ...intake, household: { ...intake.household, children } }).get(
        "two-wheeler",
      )?.travellers;
    expect(withChildren(3)).toBe(4);
    expect(withChildren(0)).toBe(2);
  });

  it("merges trips that share a mode with km-weighted travellers and skips trips set to none", () => {
    const intake = makeIntake();
    const schoolOnly = {
      ...intake,
      travel: {
        ...intake.travel,
        schoolRunMode: "car-petrol" as const,
        commuteMode: "none" as const,
      },
    };
    expect([...weeklyTripsByMode(schoolOnly)]).toEqual([["car-petrol", { km: 30, travellers: 2 }]]);
    const shared = {
      ...intake,
      travel: { ...intake.travel, schoolRunMode: "car-petrol" as const },
    };
    expect(weeklyTripsByMode(shared).get("car-petrol")).toEqual({ km: 150, travellers: 1.2 });
    const idle = {
      ...intake,
      travel: {
        ...intake.travel,
        commuteKm: 0,
        schoolRunMode: "car-petrol" as const,
        schoolRunKm: 0,
      },
    };
    expect(weeklyTripsByMode(idle).get("car-petrol")).toEqual({ km: 0, travellers: 1 });
  });
});
