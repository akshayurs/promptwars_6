import { describe, expect, it, vi } from "vitest";

import { downloadText, exportFileName, exportJson } from "@/lib/export";

import { makeIntake, makeWorkspace, PLACE } from "../fixtures";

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
    downloadText("{}", "plan.json");
    expect(create).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(revoke).toHaveBeenCalledWith("blob:clearair");
  });
});
