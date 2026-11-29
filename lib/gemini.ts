import "server-only";

import {
  GoogleGenAI,
  HarmBlockThreshold,
  HarmCategory,
  type GenerateContentParameters,
  type SafetySetting,
} from "@google/genai";

import { API } from "@/lib/constants";
import { systemClock, type Clock } from "@/lib/dates";
import { parseGenerated, toGenerationError, usageFields } from "@/lib/geminiResponse";
import { toGeminiResponseSchema } from "@/lib/geminiSchema";
import { logger as defaultLogger, type Logger } from "@/lib/logger";
import type { Prompt } from "@/lib/prompts";
import { GeneratedPlanSchema, type PlanContent } from "@/lib/schema/plan";
import { wait, withJitter, type Sleep, type UpstreamError } from "@/lib/upstream";

export type ModelClient = Pick<GoogleGenAI, "models">;

export type GenerationContext = { signal: AbortSignal; correlationId: string };

type Operation = keyof typeof API.geminiTemperature;

export type PlanWriter = (
  operation: Operation,
  prompt: Prompt,
  context: GenerationContext,
) => Promise<PlanContent>;

export type PlanWriterOptions = {
  clock?: Clock;
  logger?: Logger;
  /** Model id; GEMINI_MODEL overrides the default. */
  model?: string;
  /** Waits before retrying a busy model; injectable so tests do not wait. */
  sleep?: Sleep;
  /** Source of retry jitter in [0, 1). */
  random?: () => number;
};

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

const RESPONSE_JSON_SCHEMA = toGeminiResponseSchema(GeneratedPlanSchema);

const SAFETY_SETTINGS: SafetySetting[] = [
  HarmCategory.HARM_CATEGORY_HARASSMENT,
  HarmCategory.HARM_CATEGORY_HATE_SPEECH,
  HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
  HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
].map((category) => ({ category, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE }));

const requestFor = (
  model: string,
  { operation, prompt, signal }: { operation: Operation; prompt: Prompt; signal: AbortSignal },
): GenerateContentParameters => ({
  model,
  contents: prompt.user,
  config: {
    systemInstruction: prompt.system,
    responseMimeType: "application/json",
    responseJsonSchema: RESPONSE_JSON_SCHEMA,
    safetySettings: SAFETY_SETTINGS,
    temperature: API.geminiTemperature[operation],
    maxOutputTokens: API.geminiMaxOutputTokens,
    thinkingConfig: { thinkingBudget: API.geminiThinkingBudget },
    abortSignal: signal,
  },
});

/**
 * Plan writer over the Gemini client: structured JSON output, explicit safety thresholds and one
 * retry on a malformed reply or, after a jittered pause, on a busy model.
 */
export const createPlanWriter = (
  client: ModelClient,
  {
    clock = systemClock,
    logger = defaultLogger,
    model = API.geminiModel,
    sleep = wait,
    random = Math.random,
  }: PlanWriterOptions = {},
): PlanWriter => {
  const call = async (
    operation: Operation,
    prompt: Prompt,
    { context, attempt }: { context: GenerationContext; attempt: number },
  ): Promise<PlanContent> => {
    const startedAt = clock().getTime();
    const response = await client.models.generateContent(
      requestFor(model, { operation, prompt, signal: context.signal }),
    );
    logger.info("model call", {
      correlationId: context.correlationId,
      operation,
      attempt,
      durationMs: clock().getTime() - startedAt,
      ...usageFields(response.usageMetadata),
    });
    return parseGenerated(response);
  };

  return async (operation, prompt, context) => {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await call(operation, prompt, { context, attempt });
      } catch (error) {
        const failure = toGenerationError(error);
        const delayMs = retryDelay(failure, random);
        const canRetry = attempt <= API.geminiRetries && !context.signal.aborted;
        if (delayMs === undefined || !canRetry) {
          throw failure;
        }
        if (delayMs > 0) {
          logger.info("model busy, retrying", {
            correlationId: context.correlationId,
            attempt,
            delayMs,
          });
          await sleep(delayMs);
        }
      }
    }
  };
};

/** Gemini SDK client with the request timeout applied to every call. */
export const createGeminiClient = (apiKey: string): ModelClient =>
  new GoogleGenAI({ apiKey, httpOptions: { timeout: API.requestTimeoutMs } });
