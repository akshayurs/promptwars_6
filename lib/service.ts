import "server-only";

import type { AirDataClient } from "@/lib/air/openMeteo";
import { API } from "@/lib/constants";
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

export type AirService = {
  places(query: string, context: GenerationContext): Promise<Place[]>;
  air(place: Place, context: GenerationContext): Promise<AirSnapshot>;
};

export type PlanService = {
  plan(request: PlanRequest, context: GenerationContext): Promise<PlanResponse>;
  refine(request: RefineRequest, context: GenerationContext): Promise<PlanResponse>;
};

/** Place search and air lookups, which never touch the model. */
export const createAirService = (airData: () => AirDataClient): AirService => ({
  places: (query, { signal }) => airData().searchPlaces(query, signal),
  air: (place, { signal }) => airData().snapshot(place, signal),
});

export type PlanServiceDependencies = {
  airData: () => AirDataClient;
  /** Loaded on first use, so routes that never call the model never load its SDK. */
  writer: () => Promise<PlanWriter>;
  nextId: IdFactory;
  /** Fresh prompt-tag boundary per model call. */
  nextBoundary?: BoundaryFactory;
  /** Time the air lookup may take before the model call. */
  airTimeoutMs?: number;
};

/**
 * Plan use cases: air data is always fetched on the server from the stored place (so the model
 * never sees client-supplied readings), under its own shorter budget so the model keeps the rest.
 */
export const createPlanService = ({
  airData,
  writer,
  nextId,
  nextBoundary = randomBoundary,
  airTimeoutMs = API.stageTimeoutMs.planAir,
}: PlanServiceDependencies): PlanService => {
  const airFor = ({ place }: PlanRequest["intake"], { signal }: GenerationContext) =>
    airData().snapshot(place, AbortSignal.any([signal, AbortSignal.timeout(airTimeoutMs)]));
  return {
    async plan({ intake }, context) {
      const air = await airFor(intake, context);
      const write = await writer();
      const { content } = splitReply(
        await write("generate", buildPlanPrompt(intake, air, nextBoundary()), context),
      );
      return { plan: withIds(normalisePlan(content, intake), nextId), air };
    },
    async refine({ intake, plan, instruction }, context) {
      const air = await airFor(intake, context);
      const write = await writer();
      const prompt = buildRefinePrompt(
        { intake, snapshot: air, plan: planContent(plan), instruction },
        nextBoundary(),
      );
      const { content, reply } = splitReply(await write("refine", prompt, context));
      const revised = withIds(normalisePlan(content, intake), nextId);
      return reply === undefined ? { plan: revised, air } : { plan: revised, air, reply };
    },
  };
};
