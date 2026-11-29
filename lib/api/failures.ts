import "server-only";

import { API, SECOND_MS } from "@/lib/constants";
import type { Logger } from "@/lib/logger";
import { UpstreamError, untilAborted } from "@/lib/upstream";

import { emptyResponse, errorResponse, jsonResponse, type HeaderMap } from "./responses";

export type Exchange = { correlationId: string; headers: HeaderMap; logger: Logger };

/** The route's time limit: `signal` also aborts when the client goes away. */
export type Deadline = { timeout: AbortSignal; signal: AbortSignal; at: number };

// Non-standard but widely logged status for "client closed the request".
const CLIENT_CLOSED_REQUEST = 499;

const STATUS_BY_FAILURE: Record<UpstreamError["code"], number> = {
  timeout: 504,
  malformed: 502,
  upstream: 502,
  busy: 503,
};

// A busy dependency's own hint wins over the default pause.
const retryAfter = (error: UpstreamError): HeaderMap => {
  if (error.code !== "busy") {
    return {};
  }
  const seconds =
    error.retryAfterMs === undefined
      ? API.busyRetryAfterSeconds
      : Math.ceil(error.retryAfterMs / SECOND_MS);
  return { "Retry-After": String(seconds) };
};

/** Maps a failed execution to its response: typed upstream failures keep their safe message. */
const failureResponse = (
  error: unknown,
  { correlationId, headers, logger }: Exchange,
): Response => {
  if (error instanceof UpstreamError) {
    const upstream =
      error.upstreamStatus === undefined ? {} : { upstreamStatus: error.upstreamStatus };
    logger.warn("upstream failed", { correlationId, code: error.code, ...upstream });
    return errorResponse(
      { error: error.message },
      {
        status: STATUS_BY_FAILURE[error.code],
        correlationId,
        headers: { ...headers, ...retryAfter(error) },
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

/**
 * Answers with the work's result, or as soon as the deadline passes or the client leaves; the work
 * itself may keep running, and its caller decides when its resources are freed.
 */
export const settle = async (
  work: Promise<unknown>,
  { request, exchange, deadline }: { request: Request; exchange: Exchange; deadline: Deadline },
): Promise<Response> => {
  const { correlationId, headers } = exchange;
  try {
    const body = await untilAborted(work, deadline.signal);
    return jsonResponse(body, { status: 200, correlationId, headers });
  } catch (error) {
    if (request.signal.aborted) {
      exchange.logger.info("client closed request", { correlationId });
      return emptyResponse({ status: CLIENT_CLOSED_REQUEST, correlationId, headers });
    }
    const failure = deadline.timeout.aborted
      ? new UpstreamError("timeout", "That took too long. Please try again.")
      : error;
    return failureResponse(failure, exchange);
  }
};
