import { describe, expect, it } from "vitest";

import { COMMUTE_MODES } from "@/lib/constants";
import { COMMUTE_MODE_OPTIONS, commuteModeLabel, HEATING_LABELS, optionsOf } from "@/lib/labels";

describe("labels", () => {
  it("names every trip mode, with none meaning no trip", () => {
    expect(commuteModeLabel("none")).toBe("No regular trip");
    expect(commuteModeLabel("metro")).toBe("Metro or tram");
    expect(COMMUTE_MODE_OPTIONS.map((option) => option.value)).toEqual([...COMMUTE_MODES]);
  });

  it("turns a label map into select options in order", () => {
    expect(optionsOf(HEATING_LABELS)[0]).toEqual({ value: "none", label: "No heating" });
  });
});
