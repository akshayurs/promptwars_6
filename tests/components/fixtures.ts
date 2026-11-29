import type { PlanResponse } from "@/lib/schema/api";
import type { RoutineItem, Swap } from "@/lib/schema/plan";

import { makeAir, makePlan, makeResponse, makeWorkspace } from "../fixtures";

export { makeAir, makeHourly, makeIntake, makePlan, makeWorkspace } from "../fixtures";

const at = <T>(items: readonly T[], index: number): T => {
  const item = items[index];
  if (item === undefined) {
    throw new Error(`Fixture has no item at ${String(index)}`);
  }
  return item;
};

const plan = makePlan();

/** Ids the shared plan fixture assigns, named for the item they tag. */
export const IDS = {
  routineEvening: at(plan.routine, 0).id,
  routineWalk: at(plan.routine, 1).id,
  routineCommute: at(plan.routine, 2).id,
  routineYoga: at(plan.routine, 3).id,
  hackBoxFan: at(plan.indoorHacks, 0).id,
  hackMopping: at(plan.indoorHacks, 1).id,
  hackSealGaps: at(plan.indoorHacks, 2).id,
  swapTransport: at(plan.swaps, 0).id,
  swapHeating: at(plan.swaps, 1).id,
} as const;

/** The plan's outdoor walk (13:00), with overrides. */
export const makeRoutineItem = (overrides: Partial<RoutineItem> = {}): RoutineItem => ({
  ...at(plan.routine, 1),
  ...overrides,
});

/** The plan's AI-estimated heating swap, with overrides. */
export const makeSwap = (overrides: Partial<Swap> = {}): Swap => ({
  ...at(plan.swaps, 1),
  ...overrides,
});

/** The plan's calculated transport swap, with overrides. */
export const makeTransportSwap = (overrides: Partial<Swap> = {}): Swap => ({
  ...at(plan.swaps, 0),
  ...overrides,
});

/** A swap that carries neither a transport change nor an estimate, so it has no CO2e impact. */
export const makeBareSwap = (): Swap => {
  const { id, category, current, alternative, why, exposureEffect } = makeSwap();
  return { id, category, current, alternative, why, exposureEffect };
};

export const makePlanResponse = (overrides: Partial<PlanResponse> = {}): PlanResponse => ({
  ...makeResponse(),
  ...overrides,
});

/** Air fetched at the frozen test clock's "now", so it reads as fresh. */
export const makeFreshAir = (): ReturnType<typeof makeAir> =>
  makeAir({ fetchedAt: "2029-06-01T12:00:00.000Z" });

/** A saved workspace whose air data is fresh. */
export const makeFreshWorkspace = (): ReturnType<typeof makeWorkspace> =>
  makeWorkspace({ air: makeFreshAir() });
