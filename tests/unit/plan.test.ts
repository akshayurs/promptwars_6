import { describe, expect, it } from "vitest";

import { normalisePlan, planContent, splitReply, withIds } from "@/lib/plan";
import { PlanSchema } from "@/lib/schema/plan";

import { makeContent, makeIntake, makePlan, sequentialIds } from "../fixtures";

const intake = makeIntake();

describe("normalisePlan", () => {
  it("sorts the routine by time", () => {
    expect(normalisePlan(makeContent(), intake).routine.map((item) => item.time)).toEqual([
      "07:00",
      "08:30",
      "13:00",
      "20:00",
    ]);
  });

  it("keeps one health note per present group", () => {
    const content = makeContent();
    const health = [
      ...content.health,
      { group: "children" as const, advice: ["Duplicate"], warningSigns: ["x"] },
      { group: "pregnant" as const, advice: ["Not in this household"], warningSigns: ["x"] },
    ];
    const result = normalisePlan({ ...content, health }, intake);
    expect(result.health.map((note) => note.group)).toEqual(["children", "respiratory"]);
  });

  it("keeps transport costing only on transport swaps and estimates only elsewhere", () => {
    const [transport, heating] = makeContent().swaps;
    if (transport === undefined || heating === undefined) {
      throw new Error("fixture changed");
    }
    const swaps = [
      { ...transport, estimatedKgCo2ePerWeek: 5, estimateBasis: "guess" },
      {
        ...heating,
        transport: { fromMode: "walk" as const, toMode: "bus" as const, kmPerWeek: 1 },
      },
      { ...heating, estimatedKgCo2ePerWeek: 2, estimateBasis: undefined },
      {
        ...transport,
        category: "transport" as const,
        transport: undefined,
        estimatedKgCo2ePerWeek: undefined,
        estimateBasis: "orphan",
      },
    ];
    const result = normalisePlan(
      {
        ...makeContent(),
        swaps: swaps.map((swap) => JSON.parse(JSON.stringify(swap)) as typeof transport),
      },
      intake,
    ).swaps;
    expect(result[0]).not.toHaveProperty("estimatedKgCo2ePerWeek");
    expect(result[0]?.transport).toBeDefined();
    expect(result[1]).not.toHaveProperty("transport");
    expect(result[1]?.estimatedKgCo2ePerWeek).toBe(9);
    expect(result[2]).toMatchObject({ estimatedKgCo2ePerWeek: 2 });
    expect(result[2]).not.toHaveProperty("estimateBasis");
    expect(result[3]).not.toHaveProperty("estimateBasis");
  });
});

describe("normalisePlan transport checks", () => {
  const [transport] = makeContent().swaps;
  if (transport?.transport === undefined) {
    throw new Error("fixture changed");
  }
  const withTransport = (change: NonNullable<typeof transport.transport>) =>
    normalisePlan({ ...makeContent(), swaps: [{ ...transport, transport: change }] }, intake)
      .swaps[0];

  it("caps weekly kilometres at what the household travels by that mode", () => {
    expect(
      withTransport({ fromMode: "car-petrol", toMode: "metro", kmPerWeek: 900 })?.transport,
    ).toEqual({
      fromMode: "car-petrol",
      toMode: "metro",
      kmPerWeek: 120,
      travellers: 1,
    });
    expect(
      withTransport({ fromMode: "two-wheeler", toMode: "walk", kmPerWeek: 10 })?.transport
        ?.kmPerWeek,
    ).toBe(10);
  });

  it("drops costing for modes the household does not use and for no-op swaps", () => {
    expect(
      withTransport({ fromMode: "car-diesel", toMode: "bus", kmPerWeek: 50 }),
    ).not.toHaveProperty("transport");
    expect(
      withTransport({ fromMode: "car-petrol", toMode: "car-petrol", kmPerWeek: 50 }),
    ).not.toHaveProperty("transport");
  });
});

describe("non-transport swaps without an estimate", () => {
  it("keep no costing fields at all", () => {
    const [, heating] = makeContent().swaps;
    if (heating === undefined) {
      throw new Error("fixture changed");
    }
    const bare = { ...heating, estimatedKgCo2ePerWeek: undefined, estimateBasis: "orphan" };
    const result = normalisePlan(
      { ...makeContent(), swaps: [JSON.parse(JSON.stringify(bare)) as typeof heating] },
      intake,
    ).swaps[0];
    expect(result).not.toHaveProperty("estimatedKgCo2ePerWeek");
    expect(result).not.toHaveProperty("estimateBasis");
  });
});

describe("indoor fixes order", () => {
  it("lists free fixes before paid ones, keeping the model's order within a tier", () => {
    const hacks = normalisePlan(makeContent(), intake).indoorHacks;
    expect(hacks.map((hack) => hack.cost)).toEqual(["free", "low", "low"]);
    expect(hacks.map((hack) => hack.title)).toEqual([
      "Wet mopping",
      "Box-fan filter",
      "Seal window gaps",
    ]);
  });
});

describe("splitReply", () => {
  it("separates the model's answer from the plan content", () => {
    expect(splitReply({ ...makeContent(), reply: "Run it at night." })).toEqual({
      content: makeContent(),
      reply: "Run it at night.",
    });
    expect(splitReply(makeContent()).reply).toBeUndefined();
  });
});

describe("withIds and planContent", () => {
  it("adds an id to every item and strips them again", () => {
    const plan = withIds(makeContent(), sequentialIds());
    expect(PlanSchema.parse(plan)).toEqual(plan);
    expect(plan.routine[0]?.id).toBe("00000000-0000-4000-8000-000000000001");
    expect(planContent(plan)).toEqual(makeContent());
  });

  it("round-trips the fixture plan", () => {
    expect(withIds(planContent(makePlan()), sequentialIds())).toEqual(makePlan());
  });
});
