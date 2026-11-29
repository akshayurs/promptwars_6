import "server-only";

import {
  ApiError,
  FinishReason,
  type GenerateContentResponse,
  type GenerateContentResponseUsageMetadata,
} from "@google/genai";

import { API } from "@/lib/constants";
import { LenientPlanContentSchema } from "@/lib/schema/plan";
import type { PlanContent } from "@/lib/schema/plan";
import { UpstreamError } from "@/lib/upstream";

const SERVICE_UNAVAILABLE = "The planning service is unavailable";

const BUSY_STATUSES: ReadonlySet<number> = new Set<number>(API.geminiBusyStatuses);

const stoppedEarly = (response: GenerateContentResponse): boolean => {
  const finishReason = response.candidates?.[0]?.finishReason;
  const promptBlocked = response.promptFeedback?.blockReason !== undefined;
  return promptBlocked || (finishReason !== undefined && finishReason !== FinishReason.STOP);
};

/** Parses one model reply; safety blocks and early stops are upstream failures, not retried. */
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
    candidate = JSON.parse(text);
  } catch {
    throw new UpstreamError("malformed", "The model returned invalid JSON");
  }
  const parsed = LenientPlanContentSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new UpstreamError("malformed", "The model response did not match the plan schema");
  }
  return parsed.data;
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
    return new UpstreamError(
      "busy",
      "The planning model is busy. Please try again in a moment.",
      error.status,
    );
  }
  return new UpstreamError("upstream", SERVICE_UNAVAILABLE, error.status);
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
