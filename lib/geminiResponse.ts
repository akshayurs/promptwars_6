import "server-only";

import {
  ApiError,
  FinishReason,
  type GenerateContentResponse,
  type GenerateContentResponseUsageMetadata,
} from "@google/genai";

import { API, SECOND_MS } from "@/lib/constants";
import { sanitizeText } from "@/lib/sanitize";
import { LenientPlanContentSchema, type PlanContent } from "@/lib/schema/plan";
import { UpstreamError, withJitter } from "@/lib/upstream";

const SERVICE_UNAVAILABLE = "The planning service is unavailable";

const BUSY_STATUSES: ReadonlySet<number> = new Set<number>(API.geminiBusyStatuses);

const stoppedEarly = (response: GenerateContentResponse): boolean => {
  const finishReason = response.candidates?.[0]?.finishReason;
  const promptBlocked = response.promptFeedback?.blockReason !== undefined;
  return promptBlocked || (finishReason !== undefined && finishReason !== FinishReason.STOP);
};

// The prompt forbids links and contact details; any the model writes anyway are dropped before
// the text is shown or shared. Covers schemes (also defanged "hxxps"), bare domains on common
// TLDs (also "evil[.]com"), emails and phone numbers written with + or - / . separators.
const DOT = String.raw`(?:\.|\[\.\]|\(\.\))`;
const TLD = "(?:com|org|net|info|biz|io|co|in|uk|us|gov|edu|me|app|xyz|ly|ai|to|site|online|ru|cn)";
const CONTACT = new RegExp(
  [
    String.raw`\b[a-z][a-z0-9+.-]*:\/\/\S+`,
    String.raw`\bwww${DOT}\S+`,
    String.raw`[\w.+-]+@[\w-]+(?:${DOT}[\w-]+)+`,
    String.raw`\b[a-z0-9-]+(?:${DOT}[a-z0-9-]+)*${DOT}${TLD}\b(?:\/\S*)?`,
    String.raw`\+\d[\d\s().-]{6,}\d`,
    String.raw`\b\d{3,5}[.-]\d{3,4}[.-]\d{3,4}\b`,
  ].join("|"),
  "giu",
);
const REPEATED_SPACES = /[ \t]{2,}/gu;

// Model text is cleaned like user text: no control or invisible bidi characters, no links.
const cleanText = (_key: string, value: unknown): unknown =>
  typeof value === "string"
    ? sanitizeText(value, { multiline: true })
        .replace(CONTACT, "")
        .replace(REPEATED_SPACES, " ")
        .trim()
    : value;

/**
 * Parses one model reply, cleaning its text of invisible characters, links and contact details; safety blocks and early stops are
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
    candidate = JSON.parse(text, cleanText);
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

/** Maps SDK, abort and parse failures onto the typed upstream errors the routes understand. * @internal Exported for focused tests; the writer reaches it through `pauseBeforeRetry`.
 */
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

/**
 * Pause before retrying, or undefined when the failure is not worth retrying in this request:
 * malformed replies retry at once; a busy model after its own hint or a jittered default, unless
 * it asks for longer than the request can spare.
 */
const retryDelay = (failure: UpstreamError, random: () => number): number | undefined => {
  if (failure.code === "malformed") {
    return 0;
  }
  if (failure.code !== "busy") {
    return undefined;
  }
  const hinted = failure.retryAfterMs ?? withJitter(API.geminiBusyRetryDelayMs, random);
  return hinted <= API.geminiMaxBusyRetryDelayMs ? hinted : undefined;
};

type RetryState = { attempt: number; remainingMs: number; aborted: boolean };

/** Pause before the next attempt; rethrows the failure when a retry cannot pay off. */
export const pauseBeforeRetry = (
  error: unknown,
  { attempt, remainingMs, aborted }: RetryState,
  random: () => number,
): number => {
  const failure = toGenerationError(error);
  const delayMs = retryDelay(failure, random);
  // A retry is only worth starting when it can finish before the request's deadline.
  const affordable = delayMs !== undefined && remainingMs - delayMs >= API.geminiMinRetryBudgetMs;
  if (!affordable || attempt > API.geminiRetries || aborted) {
    throw failure;
  }
  return delayMs;
};
