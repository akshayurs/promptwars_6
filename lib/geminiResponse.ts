import "server-only";

import {
  ApiError,
  FinishReason,
  type GenerateContentResponse,
  type GenerateContentResponseUsageMetadata,
} from "@google/genai";

import { API, SECOND_MS } from "@/lib/constants";
import { LenientPlanContentSchema, type PlanContent } from "@/lib/schema/plan";
import { UpstreamError } from "@/lib/upstream";

const SERVICE_UNAVAILABLE = "The planning service is unavailable";

const BUSY_STATUSES: ReadonlySet<number> = new Set<number>(API.geminiBusyStatuses);

const stoppedEarly = (response: GenerateContentResponse): boolean => {
  const finishReason = response.candidates?.[0]?.finishReason;
  const promptBlocked = response.promptFeedback?.blockReason !== undefined;
  return promptBlocked || (finishReason !== undefined && finishReason !== FinishReason.STOP);
};

// The prompt forbids links; any the model writes anyway are dropped before the text is shown.
const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"]+/giu;
const REPEATED_SPACES = /[ \t]{2,}/gu;

const withoutLinks = (_key: string, value: unknown): unknown =>
  typeof value === "string" ? value.replace(LINK, "").replace(REPEATED_SPACES, " ").trim() : value;

/**
 * Parses one model reply, dropping any links from its text; safety blocks and early stops are
 * upstream failures, not retried.
 */
export const parseGenerated = (response: GenerateContentResponse): PlanContent => {
  if (stoppedEarly(response)) {
    throw new UpstreamError("upstream", "The model stopped before completing the plan");
  }
  const { text } = response;
  if (text === undefined || text.length === 0) {
    throw new UpstreamError("malformed", "The model returned an empty response");
  }
  let candidate: unknown;
  try {
    candidate = JSON.parse(text, withoutLinks);
  } catch {
    throw new UpstreamError("malformed", "The model returned invalid JSON");
  }
  const parsed = LenientPlanContentSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new UpstreamError("malformed", "The model response did not match the plan schema");
  }
  return parsed.data;
};

// The SDK puts the JSON error body in the message; google.rpc.RetryInfo carries "retryDelay":"17s".
const RETRY_DELAY = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/u;

const retryHint = (message: string): number | undefined => {
  const seconds = RETRY_DELAY.exec(message)?.[1];
  return seconds === undefined ? undefined : Math.ceil(Number(seconds) * SECOND_MS);
};

/** Maps SDK, abort and parse failures onto the typed upstream errors the routes understand. */
export const toGenerationError = (error: unknown): UpstreamError => {
  if (error instanceof UpstreamError) {
    return error;
  }
  if (error instanceof Error && error.name === "AbortError") {
    return new UpstreamError("timeout", "Plan generation timed out");
  }
  if (!(error instanceof ApiError)) {
    return new UpstreamError("upstream", SERVICE_UNAVAILABLE);
  }
  if (BUSY_STATUSES.has(error.status)) {
    const retryAfterMs = retryHint(error.message);
    return new UpstreamError("busy", "The planning model is busy. Please try again in a moment.", {
      upstreamStatus: error.status,
      ...(retryAfterMs === undefined ? {} : { retryAfterMs }),
    });
  }
  return new UpstreamError("upstream", SERVICE_UNAVAILABLE, { upstreamStatus: error.status });
};

/** Token counts for the call log; never includes content. */
export const usageFields = (
  usage: GenerateContentResponseUsageMetadata | undefined,
): Record<string, number> => ({
  promptTokens: usage?.promptTokenCount ?? 0,
  candidateTokens: usage?.candidatesTokenCount ?? 0,
  thoughtTokens: usage?.thoughtsTokenCount ?? 0,
  totalTokens: usage?.totalTokenCount ?? 0,
});
