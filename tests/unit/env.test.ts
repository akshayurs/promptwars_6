import { describe, expect, it, vi } from "vitest";

import { API, LIMITS } from "@/lib/constants";
import { readEnv, readSettings } from "@/lib/env";

describe("readEnv", () => {
  it("throws mentioning GEMINI_API_KEY when missing", () => {
    expect(() => readEnv({})).toThrow(/GEMINI_API_KEY/);
  });

  it("throws when blank", () => {
    expect(() => readEnv({ GEMINI_API_KEY: "   " })).toThrow(/GEMINI_API_KEY/);
  });

  it("returns the trimmed value when present", () => {
    expect(readEnv({ GEMINI_API_KEY: " test-key " })).toEqual({ GEMINI_API_KEY: "test-key" });
  });

  it("throws a fixed message that never echoes the rejected value", () => {
    const rejected = { GEMINI_API_KEY: 987654321 } as unknown as Record<string, string>;
    expect(() => readEnv(rejected)).toThrow(
      "Missing configuration: set the GEMINI_API_KEY environment variable.",
    );
    expect(() => readEnv(rejected)).not.toThrow(/987654321/);
  });

  it("reads process.env by default", () => {
    vi.stubEnv("GEMINI_API_KEY", "fake-from-process");
    expect(readEnv().GEMINI_API_KEY).toBe("fake-from-process");
  });
});

describe("readSettings", () => {
  it("defaults to the built-in model, untrusted proxy headers and the daily budget", () => {
    expect(readSettings({})).toEqual({
      geminiModel: API.geminiModel,
      trustProxyHeaders: false,
      trustPlatformHeader: false,
      dailyModelBudget: API.dailyModelBudget,
    });
  });

  it("treats blank variables as unset", () => {
    const blank = { GEMINI_MODEL: " ", TRUST_PROXY_HEADERS: "", DAILY_MODEL_BUDGET: "" };
    expect(readSettings(blank)).toEqual(readSettings({}));
  });

  it("reads overrides for the model, proxy trust and budget", () => {
    expect(
      readSettings({
        GEMINI_MODEL: " gemini-2.5-flash-lite ",
        TRUST_PROXY_HEADERS: "true",
        DAILY_MODEL_BUDGET: "50",
      }),
    ).toMatchObject({
      geminiModel: "gemini-2.5-flash-lite",
      trustProxyHeaders: true,
      dailyModelBudget: 50,
    });
  });

  it("allows a zero budget as a kill switch", () => {
    expect(readSettings({ DAILY_MODEL_BUDGET: "0" }).dailyModelBudget).toBe(0);
  });

  it("trusts the platform client-address header only on Vercel", () => {
    expect(readSettings({ VERCEL: "1" }).trustPlatformHeader).toBe(true);
    expect(readSettings({ VERCEL: "0" }).trustPlatformHeader).toBe(false);
  });

  it.each([
    ["GEMINI_MODEL", "../models/evil"],
    ["GEMINI_MODEL", "m".repeat(LIMITS.shortText + 1)],
    ["TRUST_PROXY_HEADERS", "yes"],
    ["DAILY_MODEL_BUDGET", "-1"],
    ["DAILY_MODEL_BUDGET", "1.5"],
    ["DAILY_MODEL_BUDGET", String(API.maxDailyModelBudget + 1)],
  ])("rejects %s=%s naming the variable but never the value", (name, value) => {
    expect(() => readSettings({ [name]: value })).toThrow(`Invalid configuration: check ${name}.`);
    expect(() => readSettings({ [name]: value })).not.toThrow(value);
  });

  it("reads process.env by default", () => {
    vi.stubEnv("DAILY_MODEL_BUDGET", "7");
    expect(readSettings().dailyModelBudget).toBe(7);
  });
});
