import { describe, expect, it, vi } from "vitest";

import type { AirDataClient } from "@/lib/air/openMeteo";
import type { PlanWriter } from "@/lib/gemini";
import { createService } from "@/lib/service";
import { UpstreamError } from "@/lib/upstream";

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
    nextBoundary: () => "b0undary",
  });
  return { airData, writer, service };
};

describe("createService", () => {
  it("passes place searches through with the caller's signal", async () => {
    const { service, airData } = setup();
    await expect(service.places("Delhi", context)).resolves.toEqual([PLACE]);
    expect(airData.searchPlaces).toHaveBeenCalledWith("Delhi", context.signal);
  });

  it("passes air lookups through with the caller's signal", async () => {
    const { service, airData } = setup();
    await expect(service.air(PLACE, context)).resolves.toEqual(makeAir());
    expect(airData.snapshot).toHaveBeenCalledWith(PLACE, context.signal);
  });

  it("does not call the model when the air lookup fails", async () => {
    const { service, airData, writer } = setup();
    const failure = new UpstreamError("upstream", "down");
    vi.mocked(airData.snapshot).mockRejectedValue(failure);
    await expect(service.plan({ intake: makeIntake() }, context)).rejects.toBe(failure);
    expect(writer).not.toHaveBeenCalled();
  });

  it("does not call the model to refine when the air lookup fails", async () => {
    const { service, airData, writer } = setup();
    vi.mocked(airData.snapshot).mockRejectedValue(new UpstreamError("timeout", "slow"));
    await expect(
      service.refine({ intake: makeIntake(), plan: makePlan(), instruction: "x" }, context),
    ).rejects.toMatchObject({ code: "timeout" });
    expect(writer).not.toHaveBeenCalled();
  });

  it("tags prompts with a fresh random boundary by default", async () => {
    const writer = vi.fn<PlanWriter>().mockResolvedValue(makeContent());
    const airData: AirDataClient = {
      searchPlaces: vi.fn(),
      snapshot: vi.fn().mockResolvedValue(makeAir()),
    };
    const service = createService({
      airData: () => airData,
      writer: () => writer,
      nextId: sequentialIds(),
    });
    await service.plan({ intake: makeIntake() }, context);
    await service.plan({ intake: makeIntake() }, context);
    const tag = (call: number) =>
      /<air_data_([0-9a-f]+)>/.exec(writer.mock.calls[call]?.[1].user ?? "")?.[1];
    expect(tag(0)).toMatch(/^[0-9a-f]{12}$/);
    expect(tag(1)).not.toBe(tag(0));
  });

  it("generates a plan from server-fetched air data and normalises it", async () => {
    const { service, airData, writer } = setup();
    const result = await service.plan({ intake: makeIntake() }, context);
    expect(airData.snapshot).toHaveBeenCalledWith(PLACE, context.signal);
    expect(writer.mock.calls[0]?.[0]).toBe("generate");
    expect(writer.mock.calls[0]?.[1].user).toContain("<air_data_b0undary>");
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
    expect(writer.mock.calls[0]?.[1].user).toContain(
      "<request_b0undary>\nNo car on Tuesdays\n</request_b0undary>",
    );
  });

  it("returns the model's reply to a refinement request", async () => {
    const { service, writer } = setup();
    writer.mockResolvedValue({ ...makeContent(), reply: "Moved the walk to 13:00." });
    const result = await service.refine(
      { intake: makeIntake(), plan: makePlan(), instruction: "Later walk" },
      context,
    );
    expect(result.reply).toBe("Moved the walk to 13:00.");
  });

  it("omits the reply when the model gave none", async () => {
    const { service } = setup();
    const result = await service.refine(
      { intake: makeIntake(), plan: makePlan(), instruction: "Later walk" },
      context,
    );
    expect(result).not.toHaveProperty("reply");
  });
});
