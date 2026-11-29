import { COST_TIERS } from "@/lib/constants";
import type { TravelMode } from "@/lib/emissionFactors";
import { presentGroups, weeklyKmByMode } from "@/lib/household";
import type { IdFactory } from "@/lib/ids";
import { sortRoutine } from "@/lib/routine";
import type { Household, Intake } from "@/lib/schema/intake";
import type { Plan, PlanContent } from "@/lib/schema/plan";

type Swap = PlanContent["swaps"][number];

type WeeklyKm = ReadonlyMap<TravelMode, number>;

// The app costs a transport swap only for a mode the household really uses, and never for more
// kilometres than it travels that way; anything else is shown without a figure.
const checkedTransport = (
  transport: NonNullable<Swap["transport"]>,
  weeklyKm: WeeklyKm,
): Swap["transport"] => {
  const available = weeklyKm.get(transport.fromMode);
  if (available === undefined || transport.fromMode === transport.toMode) {
    return undefined;
  }
  return { ...transport, kmPerWeek: Math.min(transport.kmPerWeek, available) };
};

// A transport swap is costed by the app; any other swap keeps only the model's own estimate.
const normaliseSwap = (
  { transport, estimatedKgCo2ePerWeek, estimateBasis, ...rest }: Swap,
  weeklyKm: WeeklyKm,
): Swap => {
  if (rest.category === "transport") {
    const checked = transport === undefined ? undefined : checkedTransport(transport, weeklyKm);
    return checked === undefined ? rest : { ...rest, transport: checked };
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

const cheapestFirst = (hacks: PlanContent["indoorHacks"]): PlanContent["indoorHacks"] =>
  [...hacks].sort((left, right) => COST_TIERS.indexOf(left.cost) - COST_TIERS.indexOf(right.cost));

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
 * Applies the deterministic guards to model output: routine in time order, indoor fixes cheapest
 * first, health notes only for groups in the household (one each), and swap costing limited to the
 * household's own trips.
 */
export const normalisePlan = (content: PlanContent, intake: Intake): PlanContent => {
  const weeklyKm = weeklyKmByMode(intake.travel);
  return {
    ...content,
    routine: sortRoutine(content.routine),
    indoorHacks: cheapestFirst(content.indoorHacks),
    swaps: content.swaps.map((swap) => normaliseSwap(swap, weeklyKm)),
    health: relevantHealth(content.health, intake.household),
  };
};

/** Separates the model's answer to a request from the plan content it revised. */
export const splitReply = ({
  reply,
  ...content
}: PlanContent): { content: PlanContent; reply: string | undefined } => ({ content, reply });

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
