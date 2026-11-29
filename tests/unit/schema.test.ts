import { describe, expect, it } from "vitest";

import { PlanRequestSchema, RefineRequestSchema } from "@/lib/schema/api";
import { IntakeSchema } from "@/lib/schema/intake";
import { LenientPlanContentSchema, PlanSchema } from "@/lib/schema/plan";
import { StoredWorkspaceSchema } from "@/lib/schema/workspace";

import { makeContent, makeIntake, makePlan, makeWorkspace } from "../fixtures";

const issuePaths = (result: {
  success: boolean;
  error?: { issues: Array<{ path: PropertyKey[] }> };
}): string[] => result.error?.issues.map((issue) => issue.path.map(String).join(".")) ?? [];

describe("IntakeSchema", () => {
  it("accepts a complete intake and cleans the notes", () => {
    const parsed = IntakeSchema.parse({
      ...makeIntake(),
      notes: "  line one\r\nline​ two\u0007  ",
    });
    expect(parsed.notes).toBe("line one\nline two");
  });

  it("rejects unknown keys", () => {
    expect(IntakeSchema.safeParse({ ...makeIntake(), admin: true }).success).toBe(false);
  });

  it("needs at least one person", () => {
    const intake = makeIntake();
    const result = IntakeSchema.safeParse({
      ...intake,
      household: { ...intake.household, adults: 0, children: 0, olderAdults: 0, respiratory: 0 },
    });
    expect(issuePaths(result)).toEqual(["household.adults"]);
  });

  it("counts conditions and pregnancies only among listed people", () => {
    const intake = makeIntake();
    const result = IntakeSchema.safeParse({
      ...intake,
      household: {
        ...intake.household,
        adults: 1,
        children: 0,
        olderAdults: 0,
        respiratory: 2,
        pregnant: 2,
      },
    });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      "Count only people already listed in your household",
      "Pregnant members are counted among the adults",
    ]);
  });

  it("requires distance and days for real trips", () => {
    const intake = makeIntake();
    const result = IntakeSchema.safeParse({
      ...intake,
      travel: { ...intake.travel, commuteKm: 0, commuteDays: 0, schoolRunKm: 0, schoolRunDays: 0 },
    });
    expect(result.error?.issues.map((issue) => [issue.path.join("."), issue.message])).toEqual([
      ["travel.commuteKm", "Enter your commute distance, one way"],
      ["travel.commuteDays", "Enter how many days a week you commute"],
      ["travel.schoolRunKm", "Enter the school-run distance, one way"],
      ["travel.schoolRunDays", "Enter how many days a week you do the school run"],
    ]);
  });

  it.each([
    [{ rooms: 0 }, "Enter 1 or more"],
    [{ rooms: 2.5 }, "Use a whole number"],
    [{ purifiers: Number.NaN }, "Enter a number"],
    [{ purifiers: 11 }, "Enter 10 or fewer"],
  ])("explains invalid home numbers %o", (home, message) => {
    const intake = makeIntake();
    const result = IntakeSchema.safeParse({ ...intake, home: { ...intake.home, ...home } });
    expect(result.error?.issues[0]?.message).toBe(message);
  });

  it("bounds distances", () => {
    const intake = makeIntake();
    const result = IntakeSchema.safeParse({
      ...intake,
      travel: { ...intake.travel, commuteKm: -1, schoolRunKm: 500 },
    });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      "Distance cannot be negative",
      "Enter 100 km or less",
    ]);
  });

  it("rejects out-of-range coordinates and empty labels", () => {
    expect(
      IntakeSchema.safeParse({ ...makeIntake(), place: { label: " ", latitude: 91, longitude: 0 } })
        .success,
    ).toBe(false);
  });
});

describe("plan schemas", () => {
  it("accepts the fixture content and plan exactly", () => {
    expect(LenientPlanContentSchema.parse(makeContent())).toEqual(makeContent());
    expect(PlanSchema.parse(makePlan())).toEqual(makePlan());
  });

  it("rejects plan items without UUIDs", () => {
    const plan = makePlan();
    expect(
      PlanSchema.safeParse({
        ...plan,
        community: plan.community.map((item) => ({ ...item, id: "x" })),
      }).success,
    ).toBe(false);
  });

  it("coerces model output to fit: long text, long lists, out-of-range numbers, short times", () => {
    const content = makeContent();
    const [first] = content.routine;
    if (first === undefined) {
      throw new Error("fixture changed");
    }
    const loose = {
      ...content,
      headline: "word ".repeat(80),
      routine: [
        { ...first, time: "7:05", durationMinutes: 1_000 },
        ...Array.from({ length: 20 }, () => first),
      ],
    };
    const parsed = LenientPlanContentSchema.parse(loose);
    expect(parsed.headline.length).toBeLessThanOrEqual(200);
    expect(parsed.headline.endsWith("…")).toBe(true);
    expect(parsed.routine).toHaveLength(14);
    expect(parsed.routine[0]).toMatchObject({ time: "07:05", durationMinutes: 240 });
  });

  it("still rejects impossible times and missing sections", () => {
    const content = makeContent();
    const [first] = content.routine;
    if (first === undefined) {
      throw new Error("fixture changed");
    }
    expect(
      LenientPlanContentSchema.safeParse({
        ...content,
        routine: [{ ...first, time: "25:00" }, ...content.routine],
      }).success,
    ).toBe(false);
    expect(LenientPlanContentSchema.safeParse({ ...content, community: [] }).success).toBe(false);
  });
});

describe("request and workspace schemas", () => {
  it("accept valid requests and reject short instructions", () => {
    expect(PlanRequestSchema.safeParse({ intake: makeIntake() }).success).toBe(true);
    const refine = { intake: makeIntake(), plan: makePlan(), instruction: "ok" };
    expect(issuePaths(RefineRequestSchema.safeParse(refine))).toEqual(["instruction"]);
    expect(
      RefineRequestSchema.safeParse({ ...refine, instruction: "We bought a purifier" }).success,
    ).toBe(true);
  });

  it("accepts a stored workspace and rejects other versions", () => {
    expect(StoredWorkspaceSchema.safeParse(makeWorkspace()).success).toBe(true);
    expect(StoredWorkspaceSchema.safeParse({ ...makeWorkspace(), version: 0 }).success).toBe(false);
  });
});
