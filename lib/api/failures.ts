import "server-only";

import { API, SECOND_MS } from "@/lib/constants";
import type { Logger } from "@/lib/logger";
import { UpstreamError } from "@/lib/upstream";

import { errorResponse, type HeaderMap } from "./responses";

export type Exchange = { correlationId: string; headers: HeaderMap; logger: Logger };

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
export const failureResponse = (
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
