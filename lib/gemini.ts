import "server-only";

import { GoogleGenAI, HarmBlockThreshold, HarmCategory, type SafetySetting } from "@google/genai";

import { API } from "@/lib/constants";
import { systemClock, type Clock } from "@/lib/dates";
import { parseGenerated, toGenerationError, usageFields } from "@/lib/geminiResponse";
import { toGeminiResponseSchema } from "@/lib/geminiSchema";
import { GeneratedPlanSchema } from "@/lib/schema/plan";
import { logger as defaultLogger, type Logger } from "@/lib/logger";
import type { Prompt } from "@/lib/prompts";
import type { PlanContent } from "@/lib/schema/plan";
import type { UpstreamFailure } from "@/lib/upstream";

export type ModelClient = Pick<GoogleGenAI, "models">;

export type GenerationContext = { signal: AbortSignal; correlationId: string };

export type Operation = keyof typeof API.geminiTemperature;

export type PlanWriter = (
  operation: Operation,
  prompt: Prompt,
  context: GenerationContext,
) => Promise<PlanContent>;

export type PlanWriterOptions = {
  clock?: Clock;
  logger?: Logger;
  /** Waits before retrying a busy model; injectable so tests do not wait. */
  sleep?: (ms: number) => Promise<void>;
};

const RETRYABLE: ReadonlySet<UpstreamFailure> = new Set(["malformed", "busy"]);

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const RESPONSE_JSON_SCHEMA = toGeminiResponseSchema(GeneratedPlanSchema);

const SAFETY_SETTINGS: SafetySetting[] = [
  HarmCategory.HARM_CATEGORY_HARASSMENT,
  HarmCategory.HARM_CATEGORY_HATE_SPEECH,
  HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
  HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
].map((category) => ({ category, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE }));

/**
 * Plan writer over the Gemini client: structured JSON output, explicit safety thresholds and one
 * retry on a malformed reply or, after a short pause, on a busy model.
 */
export const createPlanWriter = (
  client: ModelClient,
  { clock = systemClock, logger = defaultLogger, sleep = wait }: PlanWriterOptions = {},
): PlanWriter => {
  const call = async (
    operation: Operation,
    prompt: Prompt,
    { context, attempt }: { context: GenerationContext; attempt: number },
  ): Promise<PlanContent> => {
    const startedAt = clock().getTime();
    const response = await client.models.generateContent({
      model: API.geminiModel,
      contents: prompt.user,
      config: {
        systemInstruction: prompt.system,
        responseMimeType: "application/json",
        responseJsonSchema: RESPONSE_JSON_SCHEMA,
        safetySettings: SAFETY_SETTINGS,
        temperature: API.geminiTemperature[operation],
        maxOutputTokens: API.geminiMaxOutputTokens,
        thinkingConfig: { thinkingBudget: API.geminiThinkingBudget },
        abortSignal: context.signal,
      },
    });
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
        const canRetry = attempt <= API.geminiRetries && !context.signal.aborted;
        if (!RETRYABLE.has(failure.code) || !canRetry) {
          throw failure;
        }
        if (failure.code === "busy") {
          logger.info("model busy, retrying", { correlationId: context.correlationId, attempt });
          await sleep(API.geminiBusyRetryDelayMs);
        }
      }
    }
  };
};

/** Gemini SDK client with the request timeout applied to every call. */
export const createGeminiClient = (apiKey: string): ModelClient =>
  new GoogleGenAI({ apiKey, httpOptions: { timeout: API.requestTimeoutMs } });
