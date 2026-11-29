import { z } from "zod";

import "@/lib/zod";
import {
  COST_TIERS,
  HOUSEHOLD_GROUPS,
  LEVELS,
  LIMITS,
  ROUTINE_SETTINGS,
  SWAP_CATEGORIES,
  TRAVEL_MODES,
} from "@/lib/constants";
import {
  describedPlanFactories,
  lenientPlanFactories,
  strictPlanFactories,
  type PlanFactories,
} from "@/lib/schema/planFactories";

const routineItem = ({ text, number, time }: PlanFactories) =>
  z.object({
    time: time().describe("Local 24-hour start time HH:MM at the household's location"),
    durationMinutes: number({ min: LIMITS.minRoutineMinutes, max: LIMITS.maxRoutineMinutes }),
    setting: z.enum(ROUTINE_SETTINGS),
    title: text(LIMITS.shortText),
    action: text(LIMITS.longText).describe("What to do, concretely"),
    why: text(LIMITS.longText).describe("Direct impact on exposure or emissions, citing the data"),
  });

const indoorHack = ({ text, list }: PlanFactories) =>
  z.object({
    title: text(LIMITS.shortText),
    steps: list(text(LIMITS.mediumText), LIMITS.hackSteps),
    cost: z.enum(COST_TIERS),
    effort: z.enum(LEVELS),
    impact: z.enum(LEVELS).describe("Expected reduction in indoor particle exposure"),
    why: text(LIMITS.longText),
  });

const transportChange = ({ number }: PlanFactories) =>
  z
    .object({
      fromMode: z.enum(TRAVEL_MODES),
      toMode: z.enum(TRAVEL_MODES),
      kmPerWeek: number({ min: 0, max: LIMITS.maxKmPerWeek }).describe(
        "Weekly distance moved to the new mode, from the household's own trips",
      ),
      travellers: number({ min: 1, max: LIMITS.maxPeoplePerGroup })
        .optional()
        .describe("Leave empty: the app fills in how many people make the trip together"),
    })
    .describe("Only for transport swaps; the app calculates the CO2e saving from these fields");

const swap = (factories: PlanFactories) =>
  z.object({
    category: z.enum(SWAP_CATEGORIES),
    current: factories.text(LIMITS.labelText).describe("The household's current habit"),
    alternative: factories.text(LIMITS.labelText),
    why: factories.text(LIMITS.longText),
    exposureEffect: factories
      .text(LIMITS.mediumText)
      .describe("How it changes what this family breathes, and what the neighbourhood breathes"),
    transport: transportChange(factories).optional(),
    estimatedKgCo2ePerWeek: factories
      .number({ min: 0, max: LIMITS.maxKgCo2ePerWeek })
      .optional()
      .describe("Only for non-transport swaps: your best estimate of weekly CO2e avoided"),
    estimateBasis: factories
      .text(LIMITS.mediumText)
      .optional()
      .describe("Assumptions behind estimatedKgCo2ePerWeek"),
  });

const healthNote = ({ text, list }: PlanFactories) =>
  z.object({
    group: z.enum(HOUSEHOLD_GROUPS).describe("Only groups present in the household"),
    advice: list(text(LIMITS.mediumText), LIMITS.healthLines),
    warningSigns: list(text(LIMITS.mediumText), LIMITS.healthLines),
  });

const communityAction = ({ text }: PlanFactories) =>
  z.object({
    title: text(LIMITS.shortText),
    how: text(LIMITS.longText),
    impact: text(LIMITS.mediumText),
  });

// Built from factories so the strict, described and lenient variants never drift apart.
const buildPlanContentSchema = (factories: PlanFactories) =>
  z.object({
    headline: factories.text(LIMITS.mediumText).describe("One sentence on today's situation"),
    overview: factories.text(LIMITS.overviewText),
    routine: factories.list(routineItem(factories), LIMITS.routine),
    indoorHacks: factories.list(indoorHack(factories), LIMITS.indoorHacks),
    swaps: factories.list(swap(factories), LIMITS.swaps),
    health: factories.list(healthNote(factories), { min: 0, max: LIMITS.health.max }),
    community: factories.list(communityAction(factories), LIMITS.community),
    reply: factories
      .text(LIMITS.longText)
      .optional()
      .describe(
        "Only when revising a plan: answer the household's request directly in one to three sentences, then name what changed",
      ),
  });

/** Source of the Gemini response JSON schema; must stay free of transforms. */
export const GeneratedPlanSchema = buildPlanContentSchema(describedPlanFactories);

/** Parses model output, truncating over-long strings and lists instead of rejecting them. */
export const LenientPlanContentSchema = buildPlanContentSchema(lenientPlanFactories);

const strict = strictPlanFactories;
const withId = <T extends z.ZodRawShape>(item: z.ZodObject<T>) =>
  item.extend({ id: z.uuid() }).strict();

/** A plan as stored and rendered: validated content with an id on every item. */
export const PlanSchema = z
  .object({
    headline: strict.text(LIMITS.mediumText),
    overview: strict.text(LIMITS.overviewText),
    routine: strict.list(withId(routineItem(strict)), LIMITS.routine),
    indoorHacks: strict.list(withId(indoorHack(strict)), LIMITS.indoorHacks),
    swaps: strict.list(withId(swap(strict)), LIMITS.swaps),
    health: strict.list(withId(healthNote(strict)), { min: 0, max: LIMITS.health.max }),
    community: strict.list(withId(communityAction(strict)), LIMITS.community),
  })
  .strict();

export type PlanContent = z.infer<ReturnType<typeof buildPlanContentSchema>>;
export type Plan = z.infer<typeof PlanSchema>;
export type RoutineItem = Plan["routine"][number];
export type IndoorHack = Plan["indoorHacks"][number];
export type Swap = Plan["swaps"][number];
export type HealthNote = Plan["health"][number];
export type CommunityAction = Plan["community"][number];
