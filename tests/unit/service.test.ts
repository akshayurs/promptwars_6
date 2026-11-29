import { describe, expect, it, vi } from "vitest";

import type { AirDataClient } from "@/lib/air/openMeteo";
import { API } from "@/lib/constants";
import type { PlanWriter } from "@/lib/gemini";
import { PlanResponseSchema } from "@/lib/schema/api";
import { createAirService, createPlanService } from "@/lib/service";
import { UpstreamError } from "@/lib/upstream";

import { makeAir, makeContent, makeIntake, makePlan, PLACE, sequentialIds } from "../fixtures";

const context = {
  signal: new AbortController().signal,
  correlationId: "c",
  deadline: Date.now() + API.requestTimeoutMs,
};

const airClient = (): AirDataClient => ({
  searchPlaces: vi.fn().mockResolvedValue([PLACE]),
  snapshot: vi.fn().mockResolvedValue(makeAir()),
});

const setup = () => {
  const airData = airClient();
  const writer = vi.fn<PlanWriter>().mockResolvedValue(makeContent());
  const service = createPlanService({
    airData: () => airData,
    writer: () => Promise.resolve(writer),
    nextId: sequentialIds(),
    nextBoundary: () => "b0undary",
  });
  return { airData, writer, service };
};

const refineRequest = (instruction = "No car on Tuesdays") => ({
  intake: makeIntake(),
  plan: makePlan(),
  instruction,
});

describe("createAirService", () => {
  it("passes place searches through with the caller's signal", async () => {
    const airData = airClient();
    await expect(createAirService(() => airData).places("Delhi", context)).resolves.toEqual([
      PLACE,
    ]);
    expect(airData.searchPlaces).toHaveBeenCalledWith("Delhi", context.signal);
  });

  it("passes air lookups through with the caller's signal", async () => {
    const airData = airClient();
    await expect(createAirService(() => airData).air(PLACE, context)).resolves.toEqual(makeAir());
    expect(airData.snapshot).toHaveBeenCalledWith(PLACE, context.signal);
  });
});

describe("createPlanService plan", () => {
  it("returns a response the client's strict schema accepts", async () => {
    const { service } = setup();
    const result = await service.plan({ intake: makeIntake() }, context);
    expect(PlanResponseSchema.safeParse(result).success).toBe(true);
  });

  it("generates from server-fetched air data and normalises the routine", async () => {
    const { service, writer } = setup();
    const result = await service.plan({ intake: makeIntake() }, context);
    expect(writer.mock.calls[0]?.[0]).toBe("generate");
    expect(writer.mock.calls[0]?.[1].user).toContain("<air_data_b0undary>");
    expect(writer.mock.calls[0]?.[2]).toBe(context);
    expect(result.air).toEqual(makeAir());
    expect(result.plan.routine.map((item) => item.time)).toEqual([
      "07:00",
      "08:30",
      "13:00",
      "20:00",
    ]);
    expect(result.plan.routine[0]?.id).toMatch(/^00000000-/);
  });

  it("looks up air for the intake's place under its own shorter budget", async () => {
    const airData = airClient();
    const service = createPlanService({
      airData: () => airData,
      writer: () => Promise.resolve(vi.fn<PlanWriter>().mockResolvedValue(makeContent())),
      nextId: sequentialIds(),
      airTimeoutMs: 5,
    });
    await service.plan({ intake: makeIntake() }, context);
    const [place, signal] = vi.mocked(airData.snapshot).mock.calls[0] ?? [];
    expect(place).toEqual(PLACE);
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
    expect(signal?.aborted).toBe(true);
    expect(context.signal.aborted).toBe(false);
  });

  it("does not call the model when the air lookup fails", async () => {
    const { service, airData, writer } = setup();
    const failure = new UpstreamError("upstream", "down");
    vi.mocked(airData.snapshot).mockRejectedValue(failure);
    await expect(service.plan({ intake: makeIntake() }, context)).rejects.toBe(failure);
    expect(writer).not.toHaveBeenCalled();
  });

  it("tags prompts with a fresh random boundary by default", async () => {
    const writer = vi.fn<PlanWriter>().mockResolvedValue(makeContent());
    const airData = airClient();
    const service = createPlanService({
      airData: () => airData,
      writer: () => Promise.resolve(writer),
      nextId: sequentialIds(),
    });
    await service.plan({ intake: makeIntake() }, context);
    await service.plan({ intake: makeIntake() }, context);
    const tag = (call: number) =>
      /<air_data_([0-9a-f]+)>/u.exec(writer.mock.calls[call]?.[1].user ?? "")?.[1];
    expect(tag(0)).toMatch(/^[0-9a-f]{12}$/u);
    expect(tag(1)).not.toBe(tag(0));
  });
});

describe("createPlanService refine", () => {
  it("returns a response the client's strict schema accepts", async () => {
    const { service } = setup();
    const result = await service.refine(refineRequest(), context);
    expect(PlanResponseSchema.safeParse(result).success).toBe(true);
  });

  it("refines with the current plan and the request", async () => {
    const { service, writer } = setup();
    await service.refine(refineRequest(), context);
    expect(writer.mock.calls[0]?.[0]).toBe("refine");
    expect(writer.mock.calls[0]?.[1].user).toContain(
      "<request_b0undary>\nNo car on Tuesdays\n</request_b0undary>",
    );
  });

  it("does not call the model to refine when the air lookup fails", async () => {
    const { service, airData, writer } = setup();
    vi.mocked(airData.snapshot).mockRejectedValue(new UpstreamError("timeout", "slow"));
    await expect(service.refine(refineRequest("x"), context)).rejects.toMatchObject({
      code: "timeout",
    });
    expect(writer).not.toHaveBeenCalled();
  });

  it("returns the model's reply to a refinement request", async () => {
    const { service, writer } = setup();
    writer.mockResolvedValue({ ...makeContent(), reply: "Moved the walk to 13:00." });
    const result = await service.refine(refineRequest("Later walk"), context);
    expect(result.reply).toBe("Moved the walk to 13:00.");
    expect(PlanResponseSchema.safeParse(result).success).toBe(true);
  });

  it("omits the reply when the model gave none", async () => {
    const { service } = setup();
    const result = await service.refine(refineRequest("Later walk"), context);
    expect(result).not.toHaveProperty("reply");
  });
});
