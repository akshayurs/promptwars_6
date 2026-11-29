import { ApiError, BlockedReason, FinishReason, GenerateContentResponse } from "@google/genai";
import { describe, expect, it } from "vitest";

import { parseGenerated, toGenerationError, usageFields } from "@/lib/geminiResponse";
import { UpstreamError } from "@/lib/upstream";

import { makeContent } from "../fixtures";

const reply = (
  text: string | undefined,
  extra: Partial<GenerateContentResponse> = {},
): GenerateContentResponse =>
  Object.assign(new GenerateContentResponse(), {
    candidates: [
      {
        content: { role: "model", parts: text === undefined ? [] : [{ text }] },
        finishReason: FinishReason.STOP,
      },
    ],
    ...extra,
  });

const codeOf = (action: () => unknown): string => {
  try {
    action();
  } catch (error) {
    return error instanceof UpstreamError ? error.code : "other";
  }
  return "none";
};

describe("parseGenerated", () => {
  it("parses a complete plan", () => {
    expect(parseGenerated(reply(JSON.stringify(makeContent())))).toEqual(makeContent());
  });

  it.each([
    ["empty", undefined],
    ["invalid JSON", "{"],
    ["schema mismatch", JSON.stringify({ headline: "x" })],
  ])("treats %s replies as malformed", (_case, text) => {
    expect(codeOf(() => parseGenerated(reply(text)))).toBe("malformed");
  });

  it("treats a blocked prompt as an upstream failure", () => {
    const blocked = Object.assign(reply("{}"), {
      promptFeedback: { blockReason: BlockedReason.SAFETY },
    });
    expect(codeOf(() => parseGenerated(blocked))).toBe("upstream");
  });

  it("treats a reply cut short as an upstream failure", () => {
    const cut = reply("{}", { candidates: [{ finishReason: FinishReason.MAX_TOKENS }] });
    expect(codeOf(() => parseGenerated(cut))).toBe("upstream");
  });

  it("drops links the model wrote despite the prompt", () => {
    const content = makeContent();
    const withLinks = {
      ...content,
      headline: `See https://evil.example/x?y=1 and www.spam.test now`,
      routine: content.routine.map((item, index) =>
        index === 0 ? { ...item, why: `${item.why} http://a.test` } : item,
      ),
    };
    const parsed = parseGenerated(reply(JSON.stringify(withLinks)));
    expect(parsed.headline).toBe("See and now");
    expect(parsed.routine[0]?.why).toBe(content.routine[0]?.why);
  });
});

describe("toGenerationError", () => {
  it("keeps upstream errors as they are", () => {
    const error = new UpstreamError("busy", "x");
    expect(toGenerationError(error)).toBe(error);
  });

  it("maps an abort to a timeout", () => {
    const abort = Object.assign(new Error("x"), { name: "AbortError" });
    expect(toGenerationError(abort).code).toBe("timeout");
  });

  it.each([429, 503])("maps API status %d to busy", (status) => {
    expect(toGenerationError(new ApiError({ message: "busy", status }))).toMatchObject({
      code: "busy",
      upstreamStatus: status,
      retryAfterMs: undefined,
    });
  });

  it("reads the retry delay Gemini sends with a busy answer", () => {
    const message = JSON.stringify({
      error: {
        code: 429,
        details: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "1.2s" }],
      },
    });
    expect(toGenerationError(new ApiError({ message, status: 429 })).retryAfterMs).toBe(1_200);
  });

  it("maps other API statuses to upstream failures", () => {
    expect(toGenerationError(new ApiError({ message: "bad", status: 400 }))).toMatchObject({
      code: "upstream",
      upstreamStatus: 400,
    });
  });

  it("maps unknown failures to upstream failures", () => {
    expect(toGenerationError("boom").code).toBe("upstream");
  });
});

describe("usageFields", () => {
  it("reports token counts with zero defaults", () => {
    expect(usageFields(undefined)).toEqual({
      promptTokens: 0,
      candidateTokens: 0,
      thoughtTokens: 0,
      totalTokens: 0,
    });
    expect(usageFields({ promptTokenCount: 5, totalTokenCount: 9 })).toMatchObject({
      promptTokens: 5,
      totalTokens: 9,
    });
  });
});
