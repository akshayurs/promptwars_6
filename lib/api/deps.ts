import "server-only";

import { createAirDataClient, type AirDataClient } from "@/lib/air/openMeteo";
import { clientKey } from "@/lib/clientAddress";
import { createConcurrencyLimiter } from "@/lib/concurrencyLimit";
import { API } from "@/lib/constants";
import { readSettings, type ServerSettings } from "@/lib/env";
import { logger } from "@/lib/logger";
import { createRateLimiter, type RateLimiterOptions } from "@/lib/rateLimit";
import { createAirService } from "@/lib/service";

import { createCapacity } from "./capacity";
import type { CspReportDependencies } from "./cspReport";
import type { RouteGuards } from "./route";

// Shared by every route. Nothing here loads the model SDK: that happens in modelDeps.ts, which
// only the plan and refine routes import.

/** Wraps a factory so it runs on first use and every later call returns the same value. */
export const memoize = <T>(factory: () => T): (() => T) => {
  const cache: { value?: T } = {};
  return () => {
    if (!("value" in cache)) {
      cache.value = factory();
    }
    return cache.value;
  };
};

// Built lazily so a missing or invalid variable fails the first request, not the build.
export const settings = memoize((): ServerSettings => readSettings());

export const airData = memoize((): AirDataClient => createAirDataClient());

const identify = (request: Request): string | undefined => clientKey(request, settings());

type LimitConfig = Omit<RateLimiterOptions, "now">;

/** Per-client guards plus the strict bucket shared by callers without a trusted address. */
export const guardsFor = (perClient: LimitConfig, unidentified: LimitConfig): RouteGuards => ({
  identify,
  limiter: createRateLimiter(perClient),
  unidentifiedLimiter: createRateLimiter(unidentified),
  inFlight: createConcurrencyLimiter(API.maxInFlightPerClient),
  logger,
});

export const airService = createAirService(airData);

/** Guards for air-data routes: cheap and cached, but still capped process-wide. */
export const dataGuards: RouteGuards = {
  ...guardsFor(API.dataRateLimit, API.unidentifiedRateLimit.data),
  capacity: createCapacity(API.dataCapacity),
};

export const cspReportDependencies: CspReportDependencies = guardsFor(
  API.cspReportRateLimit,
  API.unidentifiedRateLimit.cspReport,
);
