import "server-only";

import { API } from "@/lib/constants";
import { readEnv } from "@/lib/env";
import type { ModelGate, PlanWriter } from "@/lib/gemini";
import { randomId } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { createPlanService } from "@/lib/service";

import { createDailyQuota, createModelGate } from "./capacity";
import { airData, guardsFor, memoize, settings } from "./deps";
import type { RouteGuards } from "./route";

const modelGate = memoize((): ModelGate =>
  createModelGate({
    maxConcurrent: API.maxConcurrentGenerations,
    dailyBudget: settings().dailyModelBudget,
  }),
);

const loadWriter = async (): Promise<PlanWriter> => {
  const { createGeminiClient, createPlanWriter } = await import("@/lib/gemini");
  return createPlanWriter(createGeminiClient(readEnv().GEMINI_API_KEY), {
    logger,
    model: settings().geminiModel,
    gate: modelGate(),
  });
};

// The SDK is imported on the first model call; a failed load is retried on the next one.
let pendingWriter: Promise<PlanWriter> | undefined;
const writer = (): Promise<PlanWriter> => {
  pendingWriter ??= loadWriter().catch((error: unknown) => {
    pendingWriter = undefined;
    throw error;
  });
  return pendingWriter;
};

export const planService = createPlanService({ airData, writer, nextId: randomId });

/** Guards for routes that call the model: tight per-client rate and a per-client daily quota. */
export const modelGuards: RouteGuards = {
  ...guardsFor(API.modelRateLimit, API.unidentifiedRateLimit.model),
  quota: createDailyQuota({
    perKey: API.dailyModelRequestsPerClient,
    maxKeys: API.modelRateLimit.maxKeys,
  }),
};
