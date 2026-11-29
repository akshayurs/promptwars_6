import { presentGroups } from "@/lib/household";
import type { IdFactory } from "@/lib/ids";
import { sortRoutine } from "@/lib/routine";
import type { Household } from "@/lib/schema/intake";
import type { Plan, PlanContent } from "@/lib/schema/plan";

type Swap = PlanContent["swaps"][number];

// A transport swap is costed by the app; any other swap keeps only the model's own estimate.
const normaliseSwap = ({
  transport,
  estimatedKgCo2ePerWeek,
  estimateBasis,
  ...rest
}: Swap): Swap => {
  if (rest.category === "transport" && transport !== undefined) {
    return { ...rest, transport };
  }
  if (estimatedKgCo2ePerWeek === undefined) {
    return rest;
  }
  return {
    ...rest,
    estimatedKgCo2ePerWeek,
    ...(estimateBasis === undefined ? {} : { estimateBasis }),
  };
};

const relevantHealth = (
  health: PlanContent["health"],
  household: Household,
): PlanContent["health"] => {
  const present = new Set(presentGroups(household));
  const seen = new Set<string>();
  return health.filter((note) => {
    const keep = present.has(note.group) && !seen.has(note.group);
    seen.add(note.group);
    return keep;
  });
};

/**
 * Applies the deterministic guards to model output: routine in time order, health notes only for
 * groups in the household (one each), swap costing fields consistent with the swap category.
 */
export const normalisePlan = (content: PlanContent, household: Household): PlanContent => ({
  ...content,
  routine: sortRoutine(content.routine),
  swaps: content.swaps.map(normaliseSwap),
  health: relevantHealth(content.health, household),
});

/** Gives every plan item a fresh id. */
export const withIds = (content: PlanContent, nextId: IdFactory): Plan => {
  const tag = <T extends object>(items: readonly T[]): Array<T & { id: string }> =>
    items.map((item) => ({ ...item, id: nextId() }));
  return {
    ...content,
    routine: tag(content.routine),
    indoorHacks: tag(content.indoorHacks),
    swaps: tag(content.swaps),
    health: tag(content.health),
    community: tag(content.community),
  };
};

const withoutId = <T extends { id: string }>({ id, ...rest }: T): Omit<T, "id"> => rest;

/** The plan content the model revises, without ids. */
export const planContent = (plan: Plan): PlanContent => ({
  headline: plan.headline,
  overview: plan.overview,
  routine: plan.routine.map(withoutId),
  indoorHacks: plan.indoorHacks.map(withoutId),
  swaps: plan.swaps.map(withoutId),
  health: plan.health.map(withoutId),
  community: plan.community.map(withoutId),
});
