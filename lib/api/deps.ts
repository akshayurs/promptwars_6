import "server-only";

import { createAirDataClient, type AirDataClient } from "@/lib/air/openMeteo";
import { clientKey } from "@/lib/clientAddress";
import { createConcurrencyLimiter } from "@/lib/concurrencyLimit";
import { API } from "@/lib/constants";
import { readEnv, readSettings } from "@/lib/env";
import { createGeminiClient, createPlanWriter, type PlanWriter } from "@/lib/gemini";
import { randomId } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { createRateLimiter } from "@/lib/rateLimit";
import { createService } from "@/lib/service";

import { createCapacity, type Admission, type Capacity } from "./capacity";
import type { CspReportDependencies } from "./cspReport";
import type { RouteGuards } from "./route";

/** Wraps a factory so it runs on first use and every later call returns the same value. */
const memoize = <T>(factory: () => T): (() => T) => {
  const cache: { value?: T } = {};
  return () => {
    if (!("value" in cache)) {
      cache.value = factory();
    }
    return cache.value;
  };
};

// Built lazily so a missing or invalid variable fails the first request, not the build.
const settings = memoize(() => readSettings());
const writer = memoize((): PlanWriter =>
  createPlanWriter(createGeminiClient(readEnv().GEMINI_API_KEY), {
    logger,
    model: settings().geminiModel,
  }),
);
const airData = memoize((): AirDataClient => createAirDataClient());
const modelCapacity = memoize((): Capacity =>
  createCapacity({
    maxConcurrent: API.maxConcurrentGenerations,
    dailyBudget: settings().dailyModelBudget,
  }),
);

const identify = (request: Request): string | undefined => clientKey(request, settings());

export const service = createService({ airData, writer, nextId: randomId });

/** Guards for routes that call the model: tight per-client rate plus process-wide capacity. */
export const modelGuards: RouteGuards = {
  identify,
  limiter: createRateLimiter(API.modelRateLimit),
  inFlight: createConcurrencyLimiter(API.maxInFlightPerClient),
  logger,
  capacity: { admit: (): Admission => modelCapacity().admit() },
};

/** Guards for air-data routes, which are cheap and cached. */
export const dataGuards: RouteGuards = {
  identify,
  limiter: createRateLimiter(API.dataRateLimit),
  inFlight: createConcurrencyLimiter(API.maxInFlightPerClient),
  logger,
};

export const cspReportDependencies: CspReportDependencies = {
  identify,
  limiter: createRateLimiter(API.cspReportRateLimit),
  logger,
};
