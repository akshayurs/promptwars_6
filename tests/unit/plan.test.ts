import { describe, expect, it } from "vitest";

import { normalisePlan, planContent, withIds } from "@/lib/plan";
import { PlanSchema } from "@/lib/schema/plan";

import { makeContent, makeIntake, makePlan, sequentialIds } from "../fixtures";

const household = makeIntake().household;

describe("normalisePlan", () => {
  it("sorts the routine by time", () => {
    expect(normalisePlan(makeContent(), household).routine.map((item) => item.time)).toEqual([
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
    const result = normalisePlan({ ...content, health }, household);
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
      household,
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
