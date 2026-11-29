import "server-only";

import type { AirDataClient } from "@/lib/air/openMeteo";
import type { GenerationContext, PlanWriter } from "@/lib/gemini";
import type { IdFactory } from "@/lib/ids";
import { normalisePlan, planContent, withIds } from "@/lib/plan";
import { buildPlanPrompt, buildRefinePrompt } from "@/lib/prompts";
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
};

/**
 * Use cases behind the API: air data is always fetched on the server from the stored place, so
 * the model never sees client-supplied readings.
 */
export const createService = ({
  airData,
  writer,
  nextId,
}: ServiceDependencies): ClearAirService => ({
  places: (query, { signal }) => airData().searchPlaces(query, signal),
  air: (place, { signal }) => airData().snapshot(place, signal),
  async plan({ intake }, context) {
    const air = await airData().snapshot(intake.place, context.signal);
    const content = await writer()("generate", buildPlanPrompt(intake, air), context);
    return { plan: withIds(normalisePlan(content, intake.household), nextId), air };
  },
  async refine({ intake, plan, instruction }, context) {
    const air = await airData().snapshot(intake.place, context.signal);
    const prompt = buildRefinePrompt({
      intake,
      snapshot: air,
      plan: planContent(plan),
      instruction,
    });
    const content = await writer()("refine", prompt, context);
    return { plan: withIds(normalisePlan(content, intake.household), nextId), air };
  },
});
