import { describe, expect, it, vi } from "vitest";

import { downloadJson, exportFileName, exportJson, summaryText } from "@/lib/export";

import { makeAir, makeIntake, makeWorkspace, PLACE } from "../fixtures";

describe("export", () => {
  it("names the file after the place and the forecast day", () => {
    expect(exportFileName(makeWorkspace())).toBe(
      "clearair-delhi-national-capital-territory-of-delh-2029-06-01.json",
    );
    const workspace = makeWorkspace({ intake: makeIntake({ place: { ...PLACE, label: "東京" } }) });
    expect(exportFileName(workspace)).toBe("clearair-plan-2029-06-01.json");
  });

  it("serialises the workspace", () => {
    expect(JSON.parse(exportJson(makeWorkspace()))).toEqual(makeWorkspace());
  });

  it("downloads through a revoked object URL", () => {
    const create = vi.fn(() => "blob:clearair");
    const revoke = vi.fn();
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    downloadJson("{}", "plan.json");
    expect(create).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(revoke).toHaveBeenCalledWith("blob:clearair");
  });

  it("writes the plan as plain text with the day and the community actions", () => {
    const lines = summaryText(makeWorkspace()).split("\n");
    expect(lines.slice(0, 4)).toEqual([
      `ClearAir plan for ${PLACE.label}`,
      makeWorkspace().plan.headline,
      "Air now: US AQI 228 (Very unhealthy), PM2.5 87.3 µg/m³.",
      "Best time outdoors 13:00–15:00 tomorrow; stay in 19:00–21:00.",
    ]);
    expect(lines).toContain("- 20:00 Seal the bedroom: Close windows and run the purifier.");
    expect(lines).toContain("- 07:00 (tomorrow) Indoor yoga: Move morning exercise indoors.");
    expect(lines).toContain("With neighbours:");
    expect(lines).toContain("- School AQI flags: Ask the school to fly AQI flags.");
  });

  it("leaves out outdoor windows when the forecast is empty", () => {
    const text = summaryText(makeWorkspace({ air: makeAir({ hourly: [] }) }));
    expect(text).not.toContain("Best time outdoors");
  });
});
