import { FinishReason, GenerateContentResponse } from "@google/genai";
import { describe, expect, it, vi } from "vitest";

import type * as GeminiModule from "@/lib/gemini";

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

vi.mock("@/lib/gemini", async (importOriginal) => ({
  ...(await importOriginal<typeof GeminiModule>()),
  createGeminiClient: vi.fn(() => ({ models: { generateContent } })),
}));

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

describe("API dependencies", () => {
  it("wire the live service to Open-Meteo and Gemini, created on first use", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => Promise.resolve(openMeteo(url))),
    );
    const { service, modelGuards, dataGuards, cspReportDependencies } =
      await import("@/lib/api/deps");
    const { createGeminiClient } = await import("@/lib/gemini");
    expect(createGeminiClient).not.toHaveBeenCalled();
    const context = { signal: new AbortController().signal, correlationId: "c" };
    const result = await service.plan({ intake: makeIntake() }, context);
    await service.plan({ intake: makeIntake() }, context);
    expect(createGeminiClient).toHaveBeenCalledTimes(1);
    expect(createGeminiClient).toHaveBeenCalledWith("test-key");
    expect(result.air.current.usAqi).toBe(180);
    expect(result.plan.routine).toHaveLength(4);
    expect(modelGuards.limiter).not.toBe(dataGuards.limiter);
    expect(cspReportDependencies.limiter.size()).toBe(0);
  });
});
