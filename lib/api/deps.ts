import "server-only";

import { createAirDataClient, type AirDataClient } from "@/lib/air/openMeteo";
import { createConcurrencyLimiter } from "@/lib/concurrencyLimit";
import { API } from "@/lib/constants";
import { readEnv } from "@/lib/env";
import { createGeminiClient, createPlanWriter, type PlanWriter } from "@/lib/gemini";
import { randomId } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { createRateLimiter } from "@/lib/rateLimit";
import { createService } from "@/lib/service";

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

// Built lazily so a missing key fails the first request, not the module import during build.
const writer = memoize((): PlanWriter =>
  createPlanWriter(createGeminiClient(readEnv().GEMINI_API_KEY), { logger }),
);
const airData = memoize((): AirDataClient => createAirDataClient());

export const service = createService({ airData, writer, nextId: randomId });

/** Guards for routes that call the model: tight rate and one bucket per client. */
export const modelGuards: RouteGuards = {
  limiter: createRateLimiter(API.modelRateLimit),
  inFlight: createConcurrencyLimiter(API.maxInFlightPerClient),
  logger,
};

/** Guards for air-data routes, which are cheap and cached. */
export const dataGuards: RouteGuards = {
  limiter: createRateLimiter(API.dataRateLimit),
  inFlight: createConcurrencyLimiter(API.maxInFlightPerClient),
  logger,
};

export const cspReportDependencies: CspReportDependencies = {
  limiter: createRateLimiter(API.cspReportRateLimit),
  logger,
};
