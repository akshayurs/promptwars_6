import "server-only";

import type { z } from "zod";

import type { ConcurrencyLimiter } from "@/lib/concurrencyLimit";
import { API, LIMITS } from "@/lib/constants";
import type { GenerationContext } from "@/lib/gemini";
import { clientKey, isCrossSiteRequest, readJsonBody } from "@/lib/http";
import type { Logger } from "@/lib/logger";
import { INVALID_FIELDS_MESSAGE } from "@/lib/messages";
import type { RateLimitDecision, RateLimiter } from "@/lib/rateLimit";
import { UpstreamError } from "@/lib/upstream";

import {
  emptyResponse,
  errorResponse,
  jsonResponse,
  rateLimitHeaders,
  rejectRequest,
  type Rejection,
} from "./responses";

export type RouteGuards = { limiter: RateLimiter; inFlight: ConcurrencyLimiter; logger: Logger };

export type RouteDefinition<TInput> = {
  schema: z.ZodType<TInput>;
  execute: (input: TInput, context: GenerationContext) => Promise<unknown>;
  guards: RouteGuards;
  timeoutMs?: number;
};

export type JsonRoute = (request: Request) => Promise<Response>;

type HeaderMap = Record<string, string>;
type Exchange = { correlationId: string; headers: HeaderMap; logger: Logger };

const STATUS_BY_FAILURE: Record<UpstreamError["code"], number> = {
  timeout: 504,
  malformed: 502,
  upstream: 502,
  busy: 503,
};

// Non-standard but widely logged status for "client closed the request".
const CLIENT_CLOSED_REQUEST = 499;

const CROSS_SITE: Rejection = {
  status: 403,
  reason: "cross_site",
  message: "Cross-site requests are not allowed",
};

const rateLimited = (decision: RateLimitDecision, headers: HeaderMap): Rejection => ({
  status: 429,
  reason: "rate_limited",
  message: "Too many requests. Please wait a moment.",
  headers: { ...headers, "Retry-After": String(decision.retryAfterSeconds) },
});

const tooManyInFlight = (headers: HeaderMap): Rejection => ({
  status: 429,
  reason: "too_many_in_flight",
  message: "Another request is still running. Please wait for it to finish.",
  headers: { ...headers, "Retry-After": String(API.inFlightRetryAfterSeconds) },
});

const failureResponse = (
  error: unknown,
  { correlationId, headers, logger }: Exchange,
): Response => {
  if (error instanceof UpstreamError) {
    const upstream =
      error.upstreamStatus === undefined ? {} : { upstreamStatus: error.upstreamStatus };
    logger.warn("upstream failed", { correlationId, code: error.code, ...upstream });
    const retryAfter =
      error.code === "busy" ? { "Retry-After": String(API.busyRetryAfterSeconds) } : {};
    return errorResponse(
      { error: error.message },
      {
        status: STATUS_BY_FAILURE[error.code],
        correlationId,
        headers: { ...headers, ...retryAfter },
      },
    );
  }
  logger.error("unexpected route error", {
    correlationId,
    reason: error instanceof Error ? error.name : "unknown",
  });
  return errorResponse(
    { error: "Something went wrong. Please try again." },
    { status: 500, correlationId, headers },
  );
};

const validationRejection = (error: z.ZodError): Rejection => ({
  status: 400,
  reason: "validation_failed",
  message: INVALID_FIELDS_MESSAGE,
  issues: error.issues.map((issue) => ({
    path: issue.path.map(String).join("."),
    message: issue.message,
  })),
});

const run = async <TInput>(
  definition: RouteDefinition<TInput>,
  input: TInput,
  { request, exchange }: { request: Request; exchange: Exchange },
): Promise<Response> => {
  const { correlationId, headers } = exchange;
  const signal = AbortSignal.any([
    AbortSignal.timeout(definition.timeoutMs ?? API.requestTimeoutMs),
    request.signal,
  ]);
  try {
    const body = await definition.execute(input, { signal, correlationId });
    return jsonResponse(body, { status: 200, correlationId, headers });
  } catch (error) {
    if (request.signal.aborted) {
      exchange.logger.info("client closed request", { correlationId });
      return emptyResponse({ status: CLIENT_CLOSED_REQUEST, correlationId, headers });
    }
    return failureResponse(error, exchange);
  }
};

/**
 * POST pipeline shared by every API route: same-site check, rate limit, capped JSON body, schema
 * validation, a per-client cap on running work, then execution under a timeout tied to the client
 * connection.
 */
export const createJsonRoute =
  <TInput>(definition: RouteDefinition<TInput>): JsonRoute =>
  async (request) => {
    const { limiter, inFlight, logger } = definition.guards;
    const correlationId = crypto.randomUUID();
    const reject = (rejection: Rejection): Response =>
      rejectRequest(rejection, correlationId, logger);
    if (isCrossSiteRequest(request)) {
      return reject(CROSS_SITE);
    }
    const key = clientKey(request);
    const decision = limiter.consume(key);
    const headers = rateLimitHeaders(decision);
    if (!decision.allowed) {
      return reject(rateLimited(decision, headers));
    }
    const body = await readJsonBody(request, LIMITS.requestBodyBytes);
    if (!body.ok) {
      return reject({ ...body, headers });
    }
    const parsed = definition.schema.safeParse(body.value);
    if (!parsed.success) {
      return reject({ ...validationRejection(parsed.error), headers });
    }
    const release = inFlight.acquire(key);
    if (release === null) {
      return reject(tooManyInFlight(headers));
    }
    try {
      return await run(definition, parsed.data, {
        request,
        exchange: { correlationId, headers, logger },
      });
    } finally {
      release();
    }
  };
