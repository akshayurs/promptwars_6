import { describe, expect, it, vi } from "vitest";

import type { AirDataClient } from "@/lib/air/openMeteo";
import type { PlanWriter } from "@/lib/gemini";
import { createService } from "@/lib/service";

import { makeAir, makeContent, makeIntake, makePlan, PLACE, sequentialIds } from "../fixtures";

const context = { signal: new AbortController().signal, correlationId: "c" };

const setup = (): {
  airData: AirDataClient;
  writer: ReturnType<typeof vi.fn<PlanWriter>>;
  service: ReturnType<typeof createService>;
} => {
  const airData: AirDataClient = {
    searchPlaces: vi.fn().mockResolvedValue([PLACE]),
    snapshot: vi.fn().mockResolvedValue(makeAir()),
  };
  const writer = vi.fn<PlanWriter>().mockResolvedValue(makeContent());
  const service = createService({
    airData: () => airData,
    writer: () => writer,
    nextId: sequentialIds(),
  });
  return { airData, writer, service };
};

describe("createService", () => {
  it("passes place search and air lookups through", async () => {
    const { service, airData } = setup();
    await expect(service.places("Delhi", context)).resolves.toEqual([PLACE]);
    await expect(service.air(PLACE, context)).resolves.toEqual(makeAir());
    expect(airData.searchPlaces).toHaveBeenCalledWith("Delhi", context.signal);
  });

  it("generates a plan from server-fetched air data and normalises it", async () => {
    const { service, airData, writer } = setup();
    const result = await service.plan({ intake: makeIntake() }, context);
    expect(airData.snapshot).toHaveBeenCalledWith(PLACE, context.signal);
    expect(writer.mock.calls[0]?.[0]).toBe("generate");
    expect(writer.mock.calls[0]?.[1].user).toContain("<air_data>");
    expect(result.air).toEqual(makeAir());
    expect(result.plan.routine.map((item) => item.time)).toEqual([
      "07:00",
      "08:30",
      "13:00",
      "20:00",
    ]);
    expect(result.plan.routine[0]?.id).toMatch(/^00000000-/);
  });

  it("refines with the current plan and the request", async () => {
    const { service, writer } = setup();
    await service.refine(
      { intake: makeIntake(), plan: makePlan(), instruction: "No car on Tuesdays" },
      context,
    );
    expect(writer.mock.calls[0]?.[0]).toBe("refine");
    expect(writer.mock.calls[0]?.[1].user).toContain("No car on Tuesdays");
  });
});
