import { FinishReason, GenerateContentResponse } from "@google/genai";
import { describe, expect, it, vi } from "vitest";

import { API } from "@/lib/constants";
import { createGeminiClient, createPlanWriter, type ModelClient } from "@/lib/gemini";
import { createLogger } from "@/lib/logger";
import { UpstreamError } from "@/lib/upstream";

import { makeContent } from "../fixtures";

const reply = (text: string): GenerateContentResponse =>
  Object.assign(new GenerateContentResponse(), {
    candidates: [
      { content: { role: "model", parts: [{ text }] }, finishReason: FinishReason.STOP },
    ],
  });

const fakeClient = (
  ...texts: string[]
): { client: ModelClient; generate: ReturnType<typeof vi.fn> } => {
  const generate = vi.fn();
  for (const text of texts) {
    generate.mockResolvedValueOnce(reply(text));
  }
  return { client: { models: { generateContent: generate } } as unknown as ModelClient, generate };
};

const prompt = { system: "sys", user: "user" };
const context = (): { signal: AbortSignal; correlationId: string } => ({
  signal: new AbortController().signal,
  correlationId: "id-1",
});
const quietLogger = (): ReturnType<typeof createLogger> => createLogger(() => undefined);

describe("createPlanWriter", () => {
  it("asks for structured JSON with the operation's temperature", async () => {
    const lines: string[] = [];
    const { client, generate } = fakeClient(JSON.stringify(makeContent()));
    const write = createPlanWriter(client, { logger: createLogger((line) => lines.push(line)) });
    await expect(write("refine", prompt, context())).resolves.toEqual(makeContent());
    const request = generate.mock.calls[0]?.[0] as {
      model: string;
      contents: string;
      config: Record<string, unknown>;
    };
    expect(request.model).toBe(API.geminiModel);
    expect(request.contents).toBe("user");
    expect(request.config).toMatchObject({
      systemInstruction: "sys",
      responseMimeType: "application/json",
      temperature: API.geminiTemperature.refine,
    });
    expect(lines[0]).toContain('"operation":"refine"');
    expect(lines[0]).not.toContain("user");
  });

  it("retries one malformed reply", async () => {
    const { client, generate } = fakeClient("{", JSON.stringify(makeContent()));
    await expect(
      createPlanWriter(client, { logger: quietLogger() })("generate", prompt, context()),
    ).resolves.toEqual(makeContent());
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it("gives up after the retry", async () => {
    const { client } = fakeClient("{", "{");
    await expect(
      createPlanWriter(client, { logger: quietLogger() })("generate", prompt, context()),
    ).rejects.toMatchObject({ code: "malformed" });
  });

  it("retries a busy model once after a pause", async () => {
    const sleep = vi.fn(() => Promise.resolve());
    const busy = new UpstreamError("busy", "busy", 503);
    const generate = vi
      .fn()
      .mockRejectedValueOnce(busy)
      .mockResolvedValueOnce(reply(JSON.stringify(makeContent())));
    const client = { models: { generateContent: generate } } as unknown as ModelClient;
    await expect(
      createPlanWriter(client, { logger: quietLogger(), sleep })("generate", prompt, context()),
    ).resolves.toEqual(makeContent());
    expect(sleep).toHaveBeenCalledWith(API.geminiBusyRetryDelayMs);

    const stillBusy = vi.fn().mockRejectedValue(busy);
    const busyClient = { models: { generateContent: stillBusy } } as unknown as ModelClient;
    await expect(
      createPlanWriter(busyClient, { logger: quietLogger(), sleep })("generate", prompt, context()),
    ).rejects.toMatchObject({ code: "busy" });
    expect(stillBusy).toHaveBeenCalledTimes(2);
  });

  it("waits with a real timer by default", async () => {
    vi.useFakeTimers();
    const generate = vi
      .fn()
      .mockRejectedValueOnce(new UpstreamError("busy", "busy"))
      .mockResolvedValueOnce(reply(JSON.stringify(makeContent())));
    const client = { models: { generateContent: generate } } as unknown as ModelClient;
    const pending = createPlanWriter(client, { logger: quietLogger() })(
      "generate",
      prompt,
      context(),
    );
    await vi.advanceTimersByTimeAsync(API.geminiBusyRetryDelayMs);
    await expect(pending).resolves.toEqual(makeContent());
    vi.useRealTimers();
  });

  it("does not retry other failures or cancelled requests", async () => {
    const generate = vi.fn().mockRejectedValue(new UpstreamError("upstream", "down"));
    const client = { models: { generateContent: generate } } as unknown as ModelClient;
    await expect(
      createPlanWriter(client, { logger: quietLogger() })("generate", prompt, context()),
    ).rejects.toMatchObject({ code: "upstream" });
    expect(generate).toHaveBeenCalledTimes(1);

    const controller = new AbortController();
    controller.abort();
    const malformed = fakeClient("{", "{");
    await expect(
      createPlanWriter(malformed.client, { logger: quietLogger() })("generate", prompt, {
        signal: controller.signal,
        correlationId: "x",
      }),
    ).rejects.toMatchObject({ code: "malformed" });
    expect(malformed.generate).toHaveBeenCalledTimes(1);
  });
});

describe("createGeminiClient", () => {
  it("builds an SDK client exposing models", () => {
    expect(createGeminiClient("test-key").models).toBeDefined();
  });
});
