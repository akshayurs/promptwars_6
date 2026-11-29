import { describe, expect, it } from "vitest";

import { orderFromNow, routineExposure, sortRoutine } from "@/lib/routine";

import { makeHourly } from "../fixtures";

const none = { hourly: makeHourly(), exerciseTime: "none" } as const;

describe("routineExposure", () => {
  it("compares an outdoor hour with the day's smokiest hour when there is no usual outing", () => {
    expect(routineExposure({ time: "13:00", setting: "outdoor" }, none)).toEqual({
      pm25: 70,
      reference: { pm25: 220, label: "the day's smokiest hour" },
      lessPercent: 68,
    });
  });

  it("compares with the household's usual outing time when it has one", () => {
    const exposure = routineExposure(
      { time: "13:00", setting: "outdoor" },
      { hourly: makeHourly(), exerciseTime: "early-morning" },
    );
    expect(exposure).toEqual({
      pm25: 70,
      reference: { pm25: 175, label: "your usual early-morning outing" },
      lessPercent: 60,
    });
  });

  it("falls back to the peak when the usual slot is outside the forecast", () => {
    const daytime = makeHourly().filter((point) => point.time.slice(11, 13) >= "09");
    const exposure = routineExposure(
      { time: "13:00", setting: "commute" },
      { hourly: daytime, exerciseTime: "early-morning" },
    );
    expect(exposure?.reference.label).toBe("the day's smokiest hour");
  });

  it("is null for indoor items and hours outside the forecast", () => {
    expect(routineExposure({ time: "13:00", setting: "indoor" }, none)).toBeNull();
    expect(
      routineExposure({ time: "13:00", setting: "outdoor" }, { hourly: [], exerciseTime: "none" }),
    ).toBeNull();
  });

  it("is null when the forecast has no daytime hours", () => {
    const night = [{ time: "2029-06-01T02:00", pm25: 100, usAqi: null, windKmh: null }];
    expect(
      routineExposure(
        { time: "02:00", setting: "outdoor" },
        { hourly: night, exerciseTime: "none" },
      ),
    ).toBeNull();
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
