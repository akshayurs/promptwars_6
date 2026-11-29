import { describe, expect, it } from "vitest";

import {
  dominantPollutant,
  guidelineMultiple,
  isStagnant,
  outdoorWindows,
  peakDaytimePm25,
  pm25At,
  reductionPercent,
  summarizeAir,
} from "@/lib/air/describe";
import { clockOf } from "@/lib/localTime";
import type { HourlyAir } from "@/lib/schema/air";

import { makeAir, makeHourly } from "../../fixtures";

const hour = (time: string, pm25: number): HourlyAir => ({
  time,
  pm25,
  usAqi: null,
  windKmh: null,
});

describe("guidelineMultiple", () => {
  it("expresses a concentration as a multiple of the WHO guideline to one decimal", () => {
    expect(guidelineMultiple(87.3, "pm25")).toBeCloseTo(5.8);
    expect(guidelineMultiple(15, "pm25")).toBe(1);
    expect(guidelineMultiple(0, "no2")).toBe(0);
  });
});

describe("dominantPollutant", () => {
  it("picks the pollutant furthest above its guideline", () => {
    expect(dominantPollutant(makeAir().current)).toBe("pm25");
    const ozoneDay = { ...makeAir().current, pm25: 5, pm10: 10, no2: 5, o3: 300, co: 100 };
    expect(dominantPollutant(ozoneDay)).toBe("o3");
  });
});

describe("isStagnant", () => {
  const current = makeAir().current;

  it("flags calm wind under a shallow mixing layer", () => {
    expect(isStagnant(current)).toBe(true);
  });

  it("treats a missing mixing-layer height as shallow when the wind is calm", () => {
    expect(isStagnant({ ...current, boundaryLayerM: null })).toBe(true);
  });

  it("is not stagnant with wind, a deep mixing layer or unknown wind", () => {
    expect(isStagnant({ ...current, windKmh: 20 })).toBe(false);
    expect(isStagnant({ ...current, boundaryLayerM: 1_200 })).toBe(false);
    expect(isStagnant({ ...current, windKmh: null })).toBe(false);
  });
});

describe("outdoorWindows", () => {
  it("finds the cleanest and smokiest two-hour daytime windows", () => {
    expect(outdoorWindows(makeHourly())).toEqual({
      cleanest: { start: "13:00", end: "15:00", averagePm25: 71 },
      worst: { start: "19:00", end: "21:00", averagePm25: 205 },
    });
  });

  it("ignores night hours and windows that would run past the active day", () => {
    const night = [
      hour("2029-06-01T23:00", 5),
      hour("2029-06-02T00:00", 5),
      hour("2029-06-02T20:00", 1),
      hour("2029-06-02T21:00", 1),
    ];
    expect(outdoorWindows(night)).toBeNull();
  });

  it("returns null when there are too few hours", () => {
    expect(outdoorWindows([hour("2029-06-01T10:00", 50)])).toBeNull();
    expect(outdoorWindows([])).toBeNull();
  });
});

describe("pm25At and peakDaytimePm25", () => {
  it("reads the forecast hour that contains a clock time", () => {
    expect(pm25At("13:45", makeHourly())).toBe(70);
    expect(pm25At("13:00", [])).toBeNull();
  });

  it("finds the daytime peak or null without daytime hours", () => {
    expect(peakDaytimePm25(makeHourly())).toBe(220);
    expect(peakDaytimePm25([hour("2029-06-01T02:00", 300)])).toBeNull();
  });

  it("extracts HH:MM from a local time", () => {
    expect(clockOf("2029-06-01T07:30")).toBe("07:30");
  });
});

describe("reductionPercent", () => {
  it("is the rounded share below the reference, never negative", () => {
    expect(reductionPercent(70, 230)).toBe(70);
    expect(reductionPercent(300, 230)).toBe(0);
    expect(reductionPercent(10, 0)).toBe(0);
  });
});

describe("summarizeAir", () => {
  it("combines the derived signals for one snapshot", () => {
    const summary = summarizeAir(makeAir());
    expect(summary).toMatchObject({ dominant: "pm25", pm25Multiple: 5.8, stagnant: true });
    expect(summary.windows?.cleanest.start).toBe("13:00");
  });
});
