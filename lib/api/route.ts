import "server-only";

import type { z } from "zod";

import type { ConcurrencyLimiter } from "@/lib/concurrencyLimit";
import { API, LIMITS } from "@/lib/constants";
import type { GenerationContext } from "@/lib/gemini";
import { isCrossSiteRequest, readJsonBody } from "@/lib/http";
import type { Logger } from "@/lib/logger";
import type { RateLimiter } from "@/lib/rateLimit";
import { UpstreamError, untilAborted } from "@/lib/upstream";

import type { Admission, Capacity } from "./capacity";
import { failureResponse, type Exchange } from "./failures";
import {
  CROSS_SITE,
  rateLimited,
  tooManyInFlight,
  validationRejection,
  withHeaders,
} from "./rejections";
import {
  emptyResponse,
  jsonResponse,
  rateLimitHeaders,
  rejectRequest,
  type HeaderMap,
  type Rejection,
} from "./responses";

export type RouteGuards = {
  /** Rate-limit key for the caller; undefined when no trusted address is known. */
  identify: (request: Request) => string | undefined;
  limiter: RateLimiter;
  inFlight: ConcurrencyLimiter;
  logger: Logger;
  /** Process-wide admission for expensive routes; cheap routes leave it out. */
  capacity?: Capacity;
};

export type RouteDefinition<TInput> = {
  schema: z.ZodType<TInput>;
  execute: (input: TInput, context: GenerationContext) => Promise<unknown>;
  guards: RouteGuards;
  timeoutMs?: number;
};

export type JsonRoute = (request: Request) => Promise<Response>;

// Non-standard but widely logged status for "client closed the request".
const CLIENT_CLOSED_REQUEST = 499;

const TIMED_OUT = new UpstreamError("timeout", "That took too long. Please try again.");

const NOTHING_HELD = (): void => undefined;

type ClientGate = { key: string | undefined; headers: HeaderMap; rejection?: Rejection };

// Callers without a trusted address skip per-client buckets: sharing one bucket would let a single
// caller starve all the others. Process-wide capacity still applies to them.
const checkClient = (guards: RouteGuards, request: Request): ClientGate => {
  const key = guards.identify(request);
  if (key === undefined) {
    return { key, headers: {} };
  }
  const decision = guards.limiter.consume(key);
  const headers = rateLimitHeaders(decision);
  return decision.allowed ? { key, headers } : { key, headers, rejection: rateLimited(decision) };
};

const admit = ({ inFlight, capacity }: RouteGuards, key: string | undefined): Admission => {
  const releaseClient = key === undefined ? NOTHING_HELD : inFlight.acquire(key);
  if (releaseClient === null) {
    return { rejection: tooManyInFlight() };
  }
  const shared = capacity?.admit() ?? { release: NOTHING_HELD };
  if ("rejection" in shared) {
    releaseClient();
    return shared;
  }
  return {
    release: () => {
      shared.release();
      releaseClient();
    },
  };
};

const run = async <TInput>(
  definition: RouteDefinition<TInput>,
  input: TInput,
  { request, exchange }: { request: Request; exchange: Exchange },
): Promise<Response> => {
  const { correlationId, headers } = exchange;
  const timeout = AbortSignal.timeout(definition.timeoutMs ?? API.requestTimeoutMs);
  const signal = AbortSignal.any([timeout, request.signal]);
  try {
    const body = await untilAborted(definition.execute(input, { signal, correlationId }), signal);
    return jsonResponse(body, { status: 200, correlationId, headers });
  } catch (error) {
    if (request.signal.aborted) {
      exchange.logger.info("client closed request", { correlationId });
      return emptyResponse({ status: CLIENT_CLOSED_REQUEST, correlationId, headers });
    }
    return failureResponse(timeout.aborted ? TIMED_OUT : error, exchange);
  }
};

/**
 * POST pipeline shared by every API route: same-site check, per-client rate limit, capped JSON
 * body, schema validation, per-client and process-wide caps on running work, then execution under
 * a timeout tied to the client connection.
 */
export const createJsonRoute =
  <TInput>(definition: RouteDefinition<TInput>): JsonRoute =>
  async (request) => {
    const { guards } = definition;
    const correlationId = crypto.randomUUID();
    const reject = (rejection: Rejection): Response =>
      rejectRequest(rejection, correlationId, guards.logger);
    if (isCrossSiteRequest(request)) {
      return reject(CROSS_SITE);
    }
    const { key, headers, rejection } = checkClient(guards, request);
    if (rejection !== undefined) {
      return reject(rejection);
    }
    const body = await readJsonBody(request, LIMITS.requestBodyBytes);
    if (!body.ok) {
      return reject({ ...body, headers });
    }
    const parsed = definition.schema.safeParse(body.value);
    if (!parsed.success) {
      return reject(withHeaders(validationRejection(parsed.error), headers));
    }
    const admission = admit(guards, key);
    if ("rejection" in admission) {
      return reject(withHeaders(admission.rejection, headers));
    }
    try {
      const exchange = { correlationId, headers, logger: guards.logger };
      return await run(definition, parsed.data, { request, exchange });
    } finally {
      admission.release();
    }
  };
