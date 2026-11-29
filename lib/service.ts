import "server-only";

import type { AirDataClient } from "@/lib/air/openMeteo";
import type { GenerationContext, PlanWriter } from "@/lib/gemini";
import type { IdFactory } from "@/lib/ids";
import { normalisePlan, planContent, splitReply, withIds } from "@/lib/plan";
import {
  buildPlanPrompt,
  buildRefinePrompt,
  randomBoundary,
  type BoundaryFactory,
} from "@/lib/prompts";
import type { AirSnapshot, Place } from "@/lib/schema/air";
import type { PlanRequest, PlanResponse, RefineRequest } from "@/lib/schema/api";

export type ClearAirService = {
  places(query: string, context: GenerationContext): Promise<Place[]>;
  air(place: Place, context: GenerationContext): Promise<AirSnapshot>;
  plan(request: PlanRequest, context: GenerationContext): Promise<PlanResponse>;
  refine(request: RefineRequest, context: GenerationContext): Promise<PlanResponse>;
};

export type ServiceDependencies = {
  airData: () => AirDataClient;
  writer: () => PlanWriter;
  nextId: IdFactory;
  /** Fresh prompt-tag boundary per model call. */
  nextBoundary?: BoundaryFactory;
};

/**
 * Use cases behind the API: air data is always fetched on the server from the stored place, so
 * the model never sees client-supplied readings.
 */
export const createService = ({
  airData,
  writer,
  nextId,
  nextBoundary = randomBoundary,
}: ServiceDependencies): ClearAirService => ({
  places: (query, { signal }) => airData().searchPlaces(query, signal),
  air: (place, { signal }) => airData().snapshot(place, signal),
  async plan({ intake }, context) {
    const air = await airData().snapshot(intake.place, context.signal);
    const { content } = splitReply(
      await writer()("generate", buildPlanPrompt(intake, air, nextBoundary()), context),
    );
    return { plan: withIds(normalisePlan(content, intake), nextId), air };
  },
  async refine({ intake, plan, instruction }, context) {
    const air = await airData().snapshot(intake.place, context.signal);
    const prompt = buildRefinePrompt(
      { intake, snapshot: air, plan: planContent(plan), instruction },
      nextBoundary(),
    );
    const { content, reply } = splitReply(await writer()("refine", prompt, context));
    const revised = withIds(normalisePlan(content, intake), nextId);
    return reply === undefined ? { plan: revised, air } : { plan: revised, air, reply };
  },
});
