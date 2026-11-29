import { AirSnapshotSchema } from "@/lib/schema/air";
import { PlanResponseSchema } from "@/lib/schema/api";
import { IntakeSchema } from "@/lib/schema/intake";
import { PlanSchema } from "@/lib/schema/plan";
import { StoredWorkspaceSchema } from "@/lib/schema/workspace";

import { makeAir, makeIntake, makePlan, makePlanResponse, makeWorkspace } from "./fixtures";

describe("component fixtures", () => {
  it("produce an air snapshot the schema accepts, with a 24-hour forecast", () => {
    const air = makeAir();

    expect(AirSnapshotSchema.safeParse(air).success).toBe(true);
    expect(air.hourly).toHaveLength(24);
  });

  it("produce an intake the schema accepts", () => {
    expect(IntakeSchema.safeParse(makeIntake()).success).toBe(true);
  });

  it("produce a plan the schema accepts, with unique item ids", () => {
    const plan = makePlan();
    const ids = [
      ...plan.routine,
      ...plan.indoorHacks,
      ...plan.swaps,
      ...plan.health,
      ...plan.community,
    ].map((item) => item.id);

    expect(PlanSchema.safeParse(plan).success).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("produce a plan response and a stored workspace the schemas accept", () => {
    expect(PlanResponseSchema.safeParse(makePlanResponse()).success).toBe(true);
    expect(StoredWorkspaceSchema.safeParse(makeWorkspace()).success).toBe(true);
  });

  it("include one calculated transport swap and one estimated swap", () => {
    const [transport, estimated] = makePlan().swaps;

    expect(transport?.transport).toBeDefined();
    expect(estimated?.estimatedKgCo2ePerWeek).toBeDefined();
    expect(estimated?.estimateBasis).toBeDefined();
  });
});
