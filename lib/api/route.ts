import "server-only";

import type { z } from "zod";

import type { ConcurrencyLimiter } from "@/lib/concurrencyLimit";
import { API, LIMITS } from "@/lib/constants";
import type { GenerationContext } from "@/lib/gemini";
import { isCrossSiteRequest, readJsonBody, type BodyResult } from "@/lib/http";
import type { Logger } from "@/lib/logger";
import type { RateLimiter } from "@/lib/rateLimit";
import { untilAborted } from "@/lib/upstream";

import type { Capacity, DailyQuota } from "./capacity";
import { settle, type Deadline } from "./failures";
import {
  BODY_TIMEOUT,
  CROSS_SITE,
  rateLimited,
  tooManyInFlight,
  validationRejection,
  withHeaders,
} from "./rejections";
import { rateLimitHeaders, rejectRequest, type HeaderMap, type Rejection } from "./responses";

/** Key shared by every caller without a trusted address; never a real address key. */
export const UNIDENTIFIED = "unidentified";

export type RouteGuards = {
  /** Rate-limit key for the caller; undefined when no trusted address is known. */
  identify: (request: Request) => string | undefined;
  /** One bucket per identified client. */
  limiter: RateLimiter;
  /** One strict bucket shared by all unidentified callers, so limits fail closed. */
  unidentifiedLimiter: RateLimiter;
  inFlight: ConcurrencyLimiter;
  logger: Logger;
  /** Requests per client per UTC day, for expensive routes. */
  quota?: DailyQuota;
  /** Process-wide admission for the route. */
  capacity?: Capacity;
};

export type RouteDefinition<TInput> = {
  schema: z.ZodType<TInput>;
  execute: (input: TInput, context: GenerationContext) => Promise<unknown>;
  guards: RouteGuards;
  timeoutMs?: number;
};

export type JsonRoute = (request: Request) => Promise<Response>;

type Pass = { key: string; headers: HeaderMap; rejection?: Rejection };

const checkClient = (guards: RouteGuards, request: Request): Pass => {
  const identified = guards.identify(request);
  const key = identified ?? UNIDENTIFIED;
  const decision = (identified === undefined ? guards.unidentifiedLimiter : guards.limiter).consume(
    key,
  );
  const headers = rateLimitHeaders(decision);
  return decision.allowed ? { key, headers } : { key, headers, rejection: rateLimited(decision) };
};

// The body gets the shorter of its own stage limit and the route's deadline.
const readBody = async (request: Request, { signal }: Deadline): Promise<BodyResult | null> => {
  const bodySignal = AbortSignal.any([signal, AbortSignal.timeout(API.stageTimeoutMs.body)]);
  try {
    return await untilAborted(readJsonBody(request, LIMITS.requestBodyBytes), bodySignal);
  } catch {
    return null;
  }
};

// Body, validation, daily quota and process-wide capacity, in that order.
const admitInput = async <TInput>(
  definition: RouteDefinition<TInput>,
  request: Request,
  { pass, deadline }: { pass: Pass; deadline: Deadline },
): Promise<{ input: TInput; release: () => void } | { rejection: Rejection }> => {
  const body = await readBody(request, deadline);
  if (body === null) {
    return { rejection: BODY_TIMEOUT };
  }
  if (!body.ok) {
    return { rejection: body };
  }
  const parsed = definition.schema.safeParse(body.value);
  if (!parsed.success) {
    return { rejection: validationRejection(parsed.error) };
  }
  const overQuota = definition.guards.quota?.consume(pass.key);
  if (overQuota !== undefined) {
    return { rejection: overQuota };
  }
  const admission = definition.guards.capacity?.admit() ?? { release: () => undefined };
  return "rejection" in admission ? admission : { input: parsed.data, release: admission.release };
};

const startDeadline = (request: Request, timeoutMs: number): Deadline => {
  const timeout = AbortSignal.timeout(timeoutMs);
  return {
    timeout,
    signal: AbortSignal.any([timeout, request.signal]),
    at: Date.now() + timeoutMs,
  };
};

/**
 * POST pipeline shared by every API route: same-site check, per-client (or shared unidentified)
 * rate limit and in-flight cap, a capped JSON body read under the route's deadline, schema
 * validation, daily quota and process-wide capacity, then execution. Slots are held until the
 * work itself settles, even when the client has gone or the deadline answered first.
 */
export const createJsonRoute =
  <TInput>(definition: RouteDefinition<TInput>): JsonRoute =>
  async (request) => {
    const { guards } = definition;
    const correlationId = crypto.randomUUID();
    const reject = (rejection: Rejection, headers: HeaderMap = {}): Response =>
      rejectRequest(withHeaders(rejection, headers), correlationId, guards.logger);
    if (isCrossSiteRequest(request)) {
      return reject(CROSS_SITE);
    }
    const pass = checkClient(guards, request);
    if (pass.rejection !== undefined) {
      return reject(pass.rejection);
    }
    const releaseClient = guards.inFlight.acquire(pass.key);
    if (releaseClient === null) {
      return reject(tooManyInFlight(), pass.headers);
    }
    const deadline = startDeadline(request, definition.timeoutMs ?? API.requestTimeoutMs);
    const admitted = await admitInput(definition, request, { pass, deadline });
    if ("rejection" in admitted) {
      releaseClient();
      return reject(admitted.rejection, pass.headers);
    }
    const context = { signal: deadline.signal, correlationId, deadline: deadline.at };
    const work = (async () => definition.execute(admitted.input, context))();
    const release = (): void => {
      admitted.release();
      releaseClient();
    };
    void work.then(release, release);
    const exchange = { correlationId, headers: pass.headers, logger: guards.logger };
    return settle(work, { request, exchange, deadline });
  };
