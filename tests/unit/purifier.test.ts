import { describe, expect, it } from "vitest";

import { purifierSizing } from "@/lib/purifier";

describe("purifierSizing", () => {
  it("sizes for five air changes an hour", () => {
    expect(purifierSizing(12, 2.7)).toEqual({ roomVolumeM3: 32, cadrM3PerHour: 162, cadrCfm: 95 });
  });

  it("clamps area and ceiling to the supported range", () => {
    expect(purifierSizing(1, 1)).toEqual(purifierSizing(4, 2));
    expect(purifierSizing(10_000, 50)).toEqual(purifierSizing(200, 6));
  });
});
