import * as GenAI from "@google/genai";
import {
  FinishReason,
  GenerateContentResponse,
  HarmBlockThreshold,
  HarmCategory,
  type GoogleGenAIOptions,
} from "@google/genai";
import { afterEach, describe, expect, it, vi } from "vitest";

import { API } from "@/lib/constants";
import { createGeminiClient, createPlanWriter, type ModelClient } from "@/lib/gemini";
import { toGeminiResponseSchema } from "@/lib/geminiSchema";
import { createLogger } from "@/lib/logger";
import { GeneratedPlanSchema } from "@/lib/schema/plan";
import { UpstreamError } from "@/lib/upstream";

import { makeContent } from "../fixtures";

const { constructed } = vi.hoisted(() => ({ constructed: [] as GoogleGenAIOptions[] }));

vi.mock("@google/genai", async (importOriginal) => {
  const original = await importOriginal<typeof GenAI>();
  class RecordingGoogleGenAI extends original.GoogleGenAI {
    constructor(options: GoogleGenAIOptions) {
      constructed.push(options);
      super(options);
    }
  }
  return { ...original, GoogleGenAI: RecordingGoogleGenAI };
});

const reply = (text: string): GenerateContentResponse =>
  Object.assign(new GenerateContentResponse(), {
    candidates: [
      { content: { role: "model", parts: [{ text }] }, finishReason: FinishReason.STOP },
    ],
  });

const PLAN_REPLY = (): GenerateContentResponse => reply(JSON.stringify(makeContent()));

const clientWith = (generate: ReturnType<typeof vi.fn>): ModelClient =>
  ({ models: { generateContent: generate } }) as unknown as ModelClient;

const fakeClient = (...texts: string[]) => {
  const generate = vi.fn();
  for (const text of texts) {
    generate.mockResolvedValueOnce(reply(text));
  }
  return { client: clientWith(generate), generate };
};

const prompt = { system: "SYS-SENTINEL-1", user: "USER-SENTINEL-2" };
const context = (
  signal = new AbortController().signal,
  remainingMs: number = API.requestTimeoutMs,
) => ({
  signal,
  correlationId: "id-1",
  deadline: Date.now() + remainingMs,
});
const quiet = createLogger(() => undefined);
const busy = (retryAfterMs?: number): UpstreamError =>
  new UpstreamError("busy", "busy", retryAfterMs === undefined ? {} : { retryAfterMs });

afterEach(() => {
  vi.useRealTimers();
});

describe("createPlanWriter request", () => {
  it("asks for structured JSON under the safety, size and thinking limits", async () => {
    const { client, generate } = fakeClient(JSON.stringify(makeContent()));
    const signal = new AbortController().signal;
    await expect(
      createPlanWriter(client, { logger: quiet })("refine", prompt, context(signal)),
    ).resolves.toEqual(makeContent());
    expect(generate).toHaveBeenCalledExactlyOnceWith({
      model: API.geminiModel,
      contents: "USER-SENTINEL-2",
      config: {
        systemInstruction: "SYS-SENTINEL-1",
        responseMimeType: "application/json",
        responseJsonSchema: toGeminiResponseSchema(GeneratedPlanSchema),
        safetySettings: [
          HarmCategory.HARM_CATEGORY_HARASSMENT,
          HarmCategory.HARM_CATEGORY_HATE_SPEECH,
          HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
          HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
        ].map((category) => ({ category, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE })),
        temperature: API.geminiTemperature.refine,
        maxOutputTokens: API.geminiMaxOutputTokens,
        thinkingConfig: { thinkingBudget: API.geminiThinkingBudget },
        abortSignal: signal,
      },
    });
  });

  it("uses the configured model id", async () => {
    const { client, generate } = fakeClient(JSON.stringify(makeContent()));
    await createPlanWriter(client, { logger: quiet, model: "gemini-test" })(
      "generate",
      prompt,
      context(),
    );
    expect(generate.mock.calls[0]?.[0]).toMatchObject({ model: "gemini-test" });
  });

  it("logs the operation and token use but never the prompt", async () => {
    const lines: string[] = [];
    const { client } = fakeClient(JSON.stringify(makeContent()));
    await createPlanWriter(client, { logger: createLogger((line) => lines.push(line)) })(
      "refine",
      prompt,
      context(),
    );
    expect(lines[0]).toContain('"operation":"refine"');
    expect(lines.join("\n")).not.toMatch(/SENTINEL/);
  });
});

describe("createPlanWriter retries", () => {
  it("retries one malformed reply at once", async () => {
    const sleep = vi.fn(() => Promise.resolve());
    const { client, generate } = fakeClient("{", JSON.stringify(makeContent()));
    await expect(
      createPlanWriter(client, { logger: quiet, sleep })("generate", prompt, context()),
    ).resolves.toEqual(makeContent());
    expect(generate).toHaveBeenCalledTimes(2);
    expect(sleep).not.toHaveBeenCalled();
  });

  it("gives up after the retry", async () => {
    const { client } = fakeClient("{", "{");
    await expect(
      createPlanWriter(client, { logger: quiet })("generate", prompt, context()),
    ).rejects.toMatchObject({ code: "malformed" });
  });

  it("retries a busy model once after a jittered pause", async () => {
    const sleep = vi.fn(() => Promise.resolve());
    const generate = vi.fn().mockRejectedValueOnce(busy()).mockResolvedValueOnce(PLAN_REPLY());
    const write = createPlanWriter(clientWith(generate), { logger: quiet, sleep, random: () => 1 });
    await expect(write("generate", prompt, context())).resolves.toEqual(makeContent());
    expect(sleep).toHaveBeenCalledExactlyOnceWith(
      API.geminiBusyRetryDelayMs * (1 - API.retryJitterRatio),
      expect.any(AbortSignal),
    );
  });

  it("waits as long as the busy model asks when that fits the request", async () => {
    const sleep = vi.fn(() => Promise.resolve());
    const generate = vi.fn().mockRejectedValueOnce(busy(2_000)).mockResolvedValueOnce(PLAN_REPLY());
    await createPlanWriter(clientWith(generate), { logger: quiet, sleep })(
      "generate",
      prompt,
      context(),
    );
    expect(sleep).toHaveBeenCalledExactlyOnceWith(2_000, expect.any(AbortSignal));
  });

  it("does not retry a busy model that asks for a longer pause than the request can spare", async () => {
    const generate = vi.fn().mockRejectedValue(busy(API.geminiMaxBusyRetryDelayMs + 1));
    await expect(
      createPlanWriter(clientWith(generate), { logger: quiet })("generate", prompt, context()),
    ).rejects.toMatchObject({ code: "busy", retryAfterMs: API.geminiMaxBusyRetryDelayMs + 1 });
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("reports busy when the model is still busy after the retry", async () => {
    const generate = vi.fn().mockRejectedValue(busy());
    const sleep = vi.fn(() => Promise.resolve());
    await expect(
      createPlanWriter(clientWith(generate), { logger: quiet, sleep })(
        "generate",
        prompt,
        context(),
      ),
    ).rejects.toMatchObject({ code: "busy" });
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it("waits with a real timer and random jitter by default", async () => {
    vi.useFakeTimers();
    const generate = vi.fn().mockRejectedValueOnce(busy()).mockResolvedValueOnce(PLAN_REPLY());
    const pending = createPlanWriter(clientWith(generate), { logger: quiet })(
      "generate",
      prompt,
      context(),
    );
    await vi.advanceTimersByTimeAsync(API.geminiBusyRetryDelayMs);
    await expect(pending).resolves.toEqual(makeContent());
  });

  it("does not retry other upstream failures", async () => {
    const generate = vi.fn().mockRejectedValue(new UpstreamError("upstream", "down"));
    await expect(
      createPlanWriter(clientWith(generate), { logger: quiet })("generate", prompt, context()),
    ).rejects.toMatchObject({ code: "upstream" });
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("does not retry a cancelled request", async () => {
    const controller = new AbortController();
    controller.abort();
    const { client, generate } = fakeClient("{", "{");
    const sleep = vi.fn(() => Promise.resolve());
    await expect(
      createPlanWriter(client, { logger: quiet, sleep })(
        "generate",
        prompt,
        context(controller.signal),
      ),
    ).rejects.toMatchObject({ code: "malformed" });
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("does not retry a malformed reply when too little of the request's time remains", async () => {
    const { client, generate } = fakeClient("{", JSON.stringify(makeContent()));
    await expect(
      createPlanWriter(client, { logger: quiet })(
        "generate",
        prompt,
        context(undefined, API.geminiMinRetryBudgetMs - 1),
      ),
    ).rejects.toMatchObject({ code: "malformed" });
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("stops the busy pause when the request is cancelled", async () => {
    const sleep = vi.fn(() => Promise.resolve());
    const generate = vi.fn().mockRejectedValueOnce(busy()).mockResolvedValueOnce(PLAN_REPLY());
    const signal = new AbortController().signal;
    await createPlanWriter(clientWith(generate), { logger: quiet, sleep })(
      "generate",
      prompt,
      context(signal),
    );
    expect(sleep).toHaveBeenCalledWith(expect.any(Number), signal);
  });
});

describe("createPlanWriter gate", () => {
  const recordingGate = (refuse?: UpstreamError) => {
    const events: string[] = [];
    return {
      events,
      gate: {
        enter: () => {
          if (refuse !== undefined) {
            throw refuse;
          }
          events.push("enter");
          return () => {
            events.push("release");
          };
        },
        charge: () => {
          events.push("charge");
        },
      },
    };
  };

  it("holds one slot for the whole request and charges every model call", async () => {
    const { gate, events } = recordingGate();
    const { client } = fakeClient("{", JSON.stringify(makeContent()));
    await createPlanWriter(client, { logger: quiet, gate })("generate", prompt, context());
    expect(events).toEqual(["enter", "charge", "charge", "release"]);
  });

  it("makes no model call when the gate refuses", async () => {
    const refused = busy(5_000);
    const { gate } = recordingGate(refused);
    const { client, generate } = fakeClient(JSON.stringify(makeContent()));
    await expect(
      createPlanWriter(client, { logger: quiet, gate })("generate", prompt, context()),
    ).rejects.toBe(refused);
    expect(generate).not.toHaveBeenCalled();
  });

  it("keeps the slot until the deadline when the client abandons a running call", async () => {
    const { gate, events } = recordingGate();
    const controller = new AbortController();
    const generate = vi.fn(() => {
      controller.abort();
      return Promise.reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
    });
    const sleep = vi.fn((ms: number) => {
      events.push(`hold ${String(ms > 0)}`);
      return Promise.resolve();
    });
    await expect(
      createPlanWriter(clientWith(generate), { logger: quiet, gate, sleep })(
        "generate",
        prompt,
        context(controller.signal),
      ),
    ).rejects.toMatchObject({ code: "timeout" });
    expect(events).toEqual(["enter", "charge", "hold true", "release"]);
  });
});

describe("createGeminiClient", () => {
  it("builds an SDK client with the request timeout on every call", () => {
    const client = createGeminiClient("test-key");
    expect(client).toBeInstanceOf(GenAI.GoogleGenAI);
    expect(constructed).toEqual([
      { apiKey: "test-key", httpOptions: { timeout: API.requestTimeoutMs } },
    ]);
  });
});
