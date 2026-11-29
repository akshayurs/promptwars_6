import { describe, expect, it } from "vitest";

import { AQI_CATEGORIES, aqiCategory } from "@/lib/aqi";

describe("aqiCategory", () => {
  it.each([
    [0, "good"],
    [50, "good"],
    [50.4, "good"],
    [50.5, "moderate"],
    [50.6, "moderate"],
    [100, "moderate"],
    [100.5, "sensitive"],
    [101, "sensitive"],
    [150, "sensitive"],
    [150.5, "unhealthy"],
    [151, "unhealthy"],
    [200, "unhealthy"],
    [200.5, "very-unhealthy"],
    [201, "very-unhealthy"],
    [300, "very-unhealthy"],
    [300.5, "hazardous"],
    [301, "hazardous"],
    [999, "hazardous"],
  ])("puts AQI %d in the %s band", (value, level) => {
    expect(aqiCategory(value).level).toBe(level);
  });

  it("treats an unreadable value as the most cautious band", () => {
    expect(aqiCategory(Number.NaN).level).toBe("hazardous");
  });

  it("clamps negative readings to the cleanest band", () => {
    expect(aqiCategory(-1).level).toBe("good");
    expect(aqiCategory(-500).level).toBe("good");
    expect(aqiCategory(Number.NEGATIVE_INFINITY).level).toBe("good");
  });

  it("treats an infinite reading as hazardous", () => {
    expect(aqiCategory(Number.POSITIVE_INFINITY).level).toBe("hazardous");
  });

  it("lists bands in ascending order with guidance for each", () => {
    const maxima = AQI_CATEGORIES.map((category) => category.max);
    expect([...maxima].sort((a, b) => a - b)).toEqual(maxima);
    expect(AQI_CATEGORIES.every((category) => category.guidance.length > 0)).toBe(true);
  });
});
