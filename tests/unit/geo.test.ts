import { describe, expect, it } from "vitest";

import { roundCoordinate } from "@/lib/geo";

describe("roundCoordinate", () => {
  it("rounds to two decimals (about one kilometre)", () => {
    expect(roundCoordinate(28.65195)).toBeCloseTo(28.65, 10);
    expect(roundCoordinate(-74.91599)).toBeCloseTo(-74.92, 10);
    expect(roundCoordinate(0)).toBe(0);
  });
});
