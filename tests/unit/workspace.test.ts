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
    expect(state).toMatchObject({
      version: 1,
      commitments: [],
      previous: null,
      planWrittenAt: makeAir().fetchedAt,
    });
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

  it.each(["2029-06-01T09:00:00.000Z", "2029-06-01T10:30:00.000Z"])(
    "keeps the same state for a refreshed snapshot fetched at %s, no newer than the one shown",
    (fetchedAt) => {
      const state = makeWorkspace();
      expect(workspaceReducer(state, { type: "updateAir", air: makeAir({ fetchedAt }) })).toBe(
        state,
      );
    },
  );

  it("keeps newer air when a refinement lands after a refresh, and dates the new plan", () => {
    const state = makeWorkspace({ air: makeAir({ fetchedAt: "2029-06-01T12:00:00.000Z" }) });
    const next = workspaceReducer(state, {
      type: "refine",
      response: { plan: makePlan(), air: makeAir() },
    });
    expect(next?.air).toBe(state.air);
    expect(next?.planWrittenAt).toBe(makeAir().fetchedAt);
  });

  it("restores the earlier plan's writing time on undo", () => {
    const written = "2029-06-01T08:00:00.000Z";
    const state = makeWorkspace({ planWrittenAt: written });
    const refined = workspaceReducer(state, { type: "refine", response: makeResponse() });
    expect(refined?.previous?.planWrittenAt).toBe(written);
    const undone = workspaceReducer(refined, { type: "undo" });
    expect(undone?.planWrittenAt).toBe(written);
  });

  it("drops the writing time on undo when the earlier plan had none", () => {
    const refined = workspaceReducer(makeWorkspace(), { type: "refine", response: makeResponse() });
    const undone = workspaceReducer(refined, { type: "undo" });
    expect(undone).not.toHaveProperty("planWrittenAt");
  });
});
