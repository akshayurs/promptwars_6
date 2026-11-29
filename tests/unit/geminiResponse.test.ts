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

  it("treats blocked prompts and early stops as upstream failures", () => {
    const blocked = Object.assign(reply("{}"), {
      promptFeedback: { blockReason: BlockedReason.SAFETY },
    });
    expect(codeOf(() => parseGenerated(blocked))).toBe("upstream");
    const cut = reply("{}", { candidates: [{ finishReason: FinishReason.MAX_TOKENS }] });
    expect(codeOf(() => parseGenerated(cut))).toBe("upstream");
  });
});

describe("toGenerationError", () => {
  it("keeps upstream errors as they are", () => {
    const error = new UpstreamError("busy", "x");
    expect(toGenerationError(error)).toBe(error);
  });

  it("maps aborts, busy statuses, other API errors and unknown failures", () => {
    expect(toGenerationError(Object.assign(new Error("x"), { name: "AbortError" })).code).toBe(
      "timeout",
    );
    expect(toGenerationError(new ApiError({ message: "busy", status: 503 }))).toMatchObject({
      code: "busy",
      upstreamStatus: 503,
    });
    expect(toGenerationError(new ApiError({ message: "quota", status: 429 })).code).toBe("busy");
    expect(toGenerationError(new ApiError({ message: "bad", status: 400 }))).toMatchObject({
      code: "upstream",
      upstreamStatus: 400,
    });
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
