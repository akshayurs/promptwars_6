import { describe, expect, it } from "vitest";

import { orderFromNow, routineExposure, sortRoutine } from "@/lib/routine";

import { makeHourly } from "../fixtures";

describe("routineExposure", () => {
  it("compares an outdoor hour with the day's peak", () => {
    expect(routineExposure({ time: "13:00", setting: "outdoor" }, makeHourly())).toEqual({
      pm25: 70,
      peakPm25: 220,
      lessThanPeakPercent: 68,
    });
  });

  it("applies to commutes too", () => {
    expect(
      routineExposure({ time: "20:10", setting: "commute" }, makeHourly())?.lessThanPeakPercent,
    ).toBe(0);
  });

  it("is null for indoor items and hours outside the forecast", () => {
    expect(routineExposure({ time: "13:00", setting: "indoor" }, makeHourly())).toBeNull();
    expect(routineExposure({ time: "13:00", setting: "outdoor" }, [])).toBeNull();
  });

  it("is null when the forecast has no daytime hours", () => {
    const night = [{ time: "2029-06-01T02:00", pm25: 100, usAqi: null, windKmh: null }];
    expect(routineExposure({ time: "02:00", setting: "outdoor" }, night)).toBeNull();
  });
});

describe("sortRoutine", () => {
  it("orders by clock time without mutating the input", () => {
    const items = [{ time: "20:00" }, { time: "07:00" }, { time: "13:30" }];
    expect(sortRoutine(items).map((item) => item.time)).toEqual(["07:00", "13:30", "20:00"]);
    expect(items[0]?.time).toBe("20:00");
  });
});

describe("orderFromNow", () => {
  it("starts at the current local hour and moves earlier times to tomorrow", () => {
    const items = [{ time: "07:00" }, { time: "17:00" }, { time: "20:30" }, { time: "16:59" }];
    expect(orderFromNow(items, "2029-06-01T17:30")).toEqual([
      { item: { time: "17:00" }, tomorrow: false },
      { item: { time: "20:30" }, tomorrow: false },
      { item: { time: "07:00" }, tomorrow: true },
      { item: { time: "16:59" }, tomorrow: true },
    ]);
  });

  it("keeps clock order at midnight", () => {
    expect(
      orderFromNow([{ time: "09:00" }, { time: "00:00" }], "2029-06-01T00:10").map(
        (entry) => entry.tomorrow,
      ),
    ).toEqual([false, false]);
  });
});
