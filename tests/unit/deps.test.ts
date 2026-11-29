import { FinishReason, GenerateContentResponse } from "@google/genai";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as GeminiModule from "@/lib/gemini";
import type * as LoggerModule from "@/lib/logger";

import { makeContent, makeIntake } from "../fixtures";

const generateContent = vi.fn(() =>
  Promise.resolve(
    Object.assign(new GenerateContentResponse(), {
      candidates: [
        {
          content: { role: "model", parts: [{ text: JSON.stringify(makeContent()) }] },
          finishReason: FinishReason.STOP,
        },
      ],
    }),
  ),
);

const sdk = vi.hoisted(() => ({ loads: 0 }));

vi.mock("@/lib/logger", async (importOriginal) => {
  const original = await importOriginal<typeof LoggerModule>();
  return { ...original, logger: original.createLogger(() => undefined) };
});

const times = Array.from(
  { length: 24 },
  (_, hour) => `2029-06-01T${String(hour).padStart(2, "0")}:00`,
);
const openMeteo = (url: string): Response =>
  new Response(
    JSON.stringify(
      url.startsWith("https://air-quality-api")
        ? {
            timezone: "Asia/Kolkata",
            current: {
              time: "2029-06-01T08:00",
              us_aqi: 180,
              pm2_5: 70,
              pm10: 80,
              nitrogen_dioxide: 30,
              ozone: 40,
              carbon_monoxide: 800,
            },
            hourly: { time: times, pm2_5: times.map(() => 70), us_aqi: times.map(() => 180) },
          }
        : {
            current: { temperature_2m: 9, wind_speed_10m: 3, relative_humidity_2m: 80 },
            hourly: {
              time: times,
              wind_speed_10m: times.map(() => 3),
              boundary_layer_height: times.map(() => 200),
            },
          },
    ),
  );

const vercelRequest = (address: string): Request =>
  new Request("http://localhost", { headers: { "x-vercel-forwarded-for": address } });

const context = () => ({
  signal: new AbortController().signal,
  correlationId: "c",
  deadline: Date.now() + 45_000,
});

beforeEach(() => {
  vi.resetModules();
  sdk.loads = 0;
  // Registered per test so each one gets a fresh module graph, error classes included.
  vi.doMock("@/lib/gemini", async (importOriginal) => {
    sdk.loads += 1;
    return {
      ...(await importOriginal<typeof GeminiModule>()),
      createGeminiClient: vi.fn(() => ({ models: { generateContent } })),
    };
  });
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => Promise.resolve(openMeteo(url))),
  );
});

describe("shared API dependencies", () => {
  it("serve air data without loading the model SDK", async () => {
    const { airService } = await import("@/lib/api/deps");
    const air = await airService.air(
      { label: "Delhi", latitude: 28.65, longitude: 77.23 },
      context(),
    );
    expect(air.current.usAqi).toBe(180);
    expect(sdk.loads).toBe(0);
  });

  it("key callers by the Vercel client address on Vercel", async () => {
    vi.stubEnv("VERCEL", "1");
    const { dataGuards, cspReportDependencies } = await import("@/lib/api/deps");
    expect(dataGuards.identify(vercelRequest("203.0.113.8"))).toBe("203.0.113.8");
    expect(cspReportDependencies.identify(vercelRequest("203.0.113.9"))).toBe("203.0.113.9");
  });

  it("leave callers unidentified without a trusted address header", async () => {
    const { dataGuards } = await import("@/lib/api/deps");
    expect(dataGuards.identify(vercelRequest("203.0.113.8"))).toBeUndefined();
  });

  it("cap air-data routes process-wide", async () => {
    const { dataGuards } = await import("@/lib/api/deps");
    expect(dataGuards.capacity?.admit()).toHaveProperty("release");
  });

  it("give data routes and CSP reports separate buckets", async () => {
    const { dataGuards, cspReportDependencies } = await import("@/lib/api/deps");
    expect(dataGuards.limiter).not.toBe(cspReportDependencies.limiter);
    expect(dataGuards.unidentifiedLimiter).not.toBe(cspReportDependencies.unidentifiedLimiter);
  });
});

describe("model API dependencies", () => {
  it("load the SDK and build the Gemini client once, on the first plan", async () => {
    vi.stubEnv("GEMINI_MODEL", "gemini-test");
    const { planService } = await import("@/lib/api/modelDeps");
    expect(sdk.loads).toBe(0);
    const result = await planService.plan({ intake: makeIntake() }, context());
    await planService.plan({ intake: makeIntake() }, context());
    const { createGeminiClient } = await import("@/lib/gemini");
    expect(createGeminiClient).toHaveBeenCalledExactlyOnceWith("test-key");
    expect(generateContent.mock.calls.at(-1)).toEqual([
      expect.objectContaining({ model: "gemini-test" }),
    ]);
    expect(result.air.current.usAqi).toBe(180);
    expect(result.plan.routine).toHaveLength(4);
  });

  it("charge every model call to the daily budget", async () => {
    vi.stubEnv("DAILY_MODEL_BUDGET", "1");
    const { planService } = await import("@/lib/api/modelDeps");
    await planService.plan({ intake: makeIntake() }, context());
    await expect(planService.plan({ intake: makeIntake() }, context())).rejects.toMatchObject({
      code: "busy",
    });
  });

  it("retry loading the model after a failed first load", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const { planService } = await import("@/lib/api/modelDeps");
    await expect(planService.plan({ intake: makeIntake() }, context())).rejects.toThrow(
      /GEMINI_API_KEY/u,
    );
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    await expect(planService.plan({ intake: makeIntake() }, context())).resolves.toHaveProperty(
      "plan",
    );
  });

  it("limit each client's plans per day", async () => {
    const { modelGuards } = await import("@/lib/api/modelDeps");
    for (let used = 0; used < 30; used += 1) {
      modelGuards.quota?.consume("client");
    }
    expect(modelGuards.quota?.consume("client")).toMatchObject({ status: 429 });
  });
});
