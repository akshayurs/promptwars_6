import { describe, expect, it } from "vitest";

import { withIds, planContent } from "@/lib/plan";
import { workspaceReducer } from "@/lib/workspace";

import { makeAir, makeIntake, makePlan, makeResponse, makeWorkspace } from "../fixtures";

const otherIds = (): (() => string) => {
  let count = 0;
  return () => {
    count += 1;
    return `11111111-1111-4111-8111-${String(count).padStart(12, "0")}`;
  };
};

describe("workspaceReducer", () => {
  it("starts a fresh workspace", () => {
    const state = workspaceReducer(null, {
      type: "start",
      intake: makeIntake(),
      response: makeResponse(),
    });
    expect(state).toMatchObject({ version: 1, commitments: [], previous: null });
  });

  it("ignores updates without a workspace and clears to null", () => {
    expect(workspaceReducer(null, { type: "undo" })).toBeNull();
    expect(workspaceReducer(makeWorkspace(), { type: "clear" })).toBeNull();
  });

  it("toggles commitments for known swap and hack ids only", () => {
    const state = makeWorkspace();
    const swapId = state.plan.swaps[0]?.id ?? "";
    const on = workspaceReducer(state, { type: "toggleCommitment", id: swapId });
    expect(on?.commitments).toEqual([swapId]);
    expect(workspaceReducer(on, { type: "toggleCommitment", id: swapId })?.commitments).toEqual([]);
    expect(workspaceReducer(state, { type: "toggleCommitment", id: "unknown" })).toBe(state);
  });

  it("refines, carrying commitments to items with the same title, and undoes once", () => {
    const plan = makePlan();
    const state = makeWorkspace({
      commitments: [plan.swaps[0]?.id ?? "", plan.indoorHacks[1]?.id ?? ""],
    });
    const content = planContent(plan);
    const refined = withIds(
      {
        ...content,
        indoorHacks: content.indoorHacks.map((hack, index) =>
          index === 1 ? { ...hack, title: "Something new" } : hack,
        ),
      },
      otherIds(),
    );
    const next = workspaceReducer(state, {
      type: "refine",
      response: { plan: refined, air: makeAir() },
    });
    expect(next?.commitments).toEqual([refined.swaps[0]?.id]);
    expect(next?.previous).toEqual({ plan: state.plan, commitments: state.commitments });
    const undone = workspaceReducer(next, { type: "undo" });
    expect(undone).toMatchObject({
      plan: state.plan,
      commitments: state.commitments,
      previous: null,
    });
    expect(workspaceReducer(undone, { type: "undo" })).toBe(undone);
  });

  it("replaces air data without touching the plan", () => {
    const state = makeWorkspace();
    const air = makeAir({ fetchedAt: "2029-06-01T12:00:00.000Z" });
    expect(workspaceReducer(state, { type: "updateAir", air })).toEqual({ ...state, air });
  });
});
