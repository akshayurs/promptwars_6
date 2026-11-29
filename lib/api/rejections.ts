import "server-only";

import type { z } from "zod";

import { API } from "@/lib/constants";
import { INVALID_FIELDS_MESSAGE } from "@/lib/messages";
import type { RateLimitDecision } from "@/lib/rateLimit";

import { rateLimitHeaders, type HeaderMap, type Rejection } from "./responses";

export const CROSS_SITE: Rejection = {
  status: 403,
  reason: "cross_site",
  message: "Cross-site requests are not allowed",
};

export const BODY_TIMEOUT: Rejection = {
  status: 408,
  reason: "body_timeout",
  message: "The request body took too long to arrive.",
};

/** 429 with Retry-After and the caller's RateLimit fields. */
export const rateLimited = (
  decision: RateLimitDecision,
  message = "Too many requests. Please wait a moment.",
): Rejection => ({
  status: 429,
  reason: "rate_limited",
  message,
  headers: { ...rateLimitHeaders(decision), "Retry-After": String(decision.retryAfterSeconds) },
});

export const tooManyInFlight = (): Rejection => ({
  status: 429,
  reason: "too_many_in_flight",
  message: "Another request is still running. Please wait for it to finish.",
  headers: { "Retry-After": String(API.inFlightRetryAfterSeconds) },
});

/** 503 when process-wide capacity is used up, with the wait before it frees. */
export const unavailable = (
  reason: "at_capacity" | "budget_exhausted",
  message: string,
  retryAfterSeconds: number,
): Rejection => ({
  status: 503,
  reason,
  message,
  headers: { "Retry-After": String(retryAfterSeconds) },
});

export const validationRejection = (error: z.ZodError): Rejection => ({
  status: 400,
  reason: "validation_failed",
  message: INVALID_FIELDS_MESSAGE,
  issues: error.issues.map((issue) => ({
    path: issue.path.map(String).join("."),
    message: issue.message,
  })),
});

/** The rejection with `headers` added underneath its own. */
export const withHeaders = (rejection: Rejection, headers: HeaderMap): Rejection => ({
  ...rejection,
  headers: { ...headers, ...rejection.headers },
});
