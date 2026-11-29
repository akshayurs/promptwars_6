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
import { parseGenerated, pauseBeforeRetry, usageFields } from "@/lib/geminiResponse";
import { toGeminiResponseSchema } from "@/lib/geminiSchema";
import { logger as defaultLogger, type Logger } from "@/lib/logger";
import type { Prompt } from "@/lib/prompts";
import { GeneratedPlanSchema, type PlanContent } from "@/lib/schema/plan";
import { wait, type Sleep } from "@/lib/upstream";

export type ModelClient = Pick<GoogleGenAI, "models">;

export type GenerationContext = {
  signal: AbortSignal;
  correlationId: string;
  /** Epoch ms by which the request must answer. */
  deadline: number;
};

type Operation = keyof typeof API.geminiTemperature;

export type PlanWriter = (
  operation: Operation,
  prompt: Prompt,
  context: GenerationContext,
) => Promise<PlanContent>;

/** Process-wide admission for model work; both methods throw a busy UpstreamError to refuse. */
export type ModelGate = {
  /** Takes a generation slot, returning its release. */
  enter(): () => void;
  /** Spends one model call from the daily budget. */
  charge(): void;
};

export type PlanWriterOptions = {
  clock?: Clock;
  logger?: Logger;
  /** Model id; GEMINI_MODEL overrides the default. */
  model?: string;
  gate?: ModelGate;
  /** Waits before retrying a busy model; injectable so tests do not wait. */
  sleep?: Sleep;
  /** Source of retry jitter in [0, 1). */
  random?: () => number;
};

const OPEN_GATE: ModelGate = {
  enter: () => () => undefined,
  charge: () => undefined,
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

type Attempt = { context: GenerationContext; attempt: number };

/**
 * Plan writer over the Gemini client: structured JSON output, explicit safety thresholds and one
 * retry on a malformed reply or, after a jittered pause, on a busy model, when enough of the
 * request's time remains. Every call is charged to the gate, which also holds a generation slot
 * until the work is really over.
 */
export const createPlanWriter = (
  client: ModelClient,
  {
    clock = systemClock,
    logger = defaultLogger,
    model = API.geminiModel,
    gate = OPEN_GATE,
    sleep = wait,
    random = Math.random,
  }: PlanWriterOptions = {},
): PlanWriter => {
  const remainingMs = ({ deadline }: GenerationContext): number => deadline - clock().getTime();

  const call = async (operation: Operation, prompt: Prompt, { context, attempt }: Attempt) => {
    gate.charge();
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

  const attempts = async (operation: Operation, prompt: Prompt, context: GenerationContext) => {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await call(operation, prompt, { context, attempt });
      } catch (error) {
        const delayMs = pauseBeforeRetry(
          error,
          { attempt, remainingMs: remainingMs(context), aborted: context.signal.aborted },
          random,
        );
        if (delayMs > 0) {
          logger.info("model busy, retrying", { correlationId: context.correlationId, delayMs });
          await sleep(delayMs, context.signal);
        }
      }
    }
  };

  return async (operation, prompt, context) => {
    const release = gate.enter();
    try {
      return await attempts(operation, prompt, context);
    } catch (error) {
      // Aborting only stops the client; the model keeps generating (and billing) until the
      // request's deadline, so the slot stays taken until then.
      if (context.signal.aborted) {
        await sleep(Math.max(0, remainingMs(context)));
      }
      throw error;
    } finally {
      release();
    }
  };
};

/** Gemini SDK client with the request timeout applied to every call. */
export const createGeminiClient = (apiKey: string): ModelClient =>
  new GoogleGenAI({ apiKey, httpOptions: { timeout: API.requestTimeoutMs } });
