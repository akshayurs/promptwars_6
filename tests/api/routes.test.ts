import { describe, expect, it, vi } from "vitest";

import { createConcurrencyLimiter } from "@/lib/concurrencyLimit";
import { createLogger } from "@/lib/logger";
import { createRateLimiter } from "@/lib/rateLimit";
import type { ClearAirService } from "@/lib/service";

import { makeAir, makeIntake, makePlan, makeResponse, PLACE } from "../fixtures";

const service = {
  places: vi.fn<ClearAirService["places"]>(),
  air: vi.fn<ClearAirService["air"]>(),
  plan: vi.fn<ClearAirService["plan"]>(),
  refine: vi.fn<ClearAirService["refine"]>(),
};

const guards = () => ({
  limiter: createRateLimiter({ capacity: 100, refillPerSecond: 1 }),
  inFlight: createConcurrencyLimiter(2),
  logger: createLogger(() => undefined),
});

vi.mock("@/lib/api/deps", () => ({
  service,
  modelGuards: guards(),
  dataGuards: guards(),
  cspReportDependencies: {
    limiter: createRateLimiter({ capacity: 100, refillPerSecond: 1 }),
    logger: createLogger(() => undefined),
  },
}));

const routes = {
  places: await import("@/app/api/places/route"),
  air: await import("@/app/api/air/route"),
  plan: await import("@/app/api/plan/route"),
  refine: await import("@/app/api/refine/route"),
  csp: await import("@/app/api/csp-report/route"),
};

const request = (path: string, body: unknown): Request =>
  new Request(`http://localhost${path}`, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });

describe("API route handlers", () => {
  it("search places", async () => {
    service.places.mockResolvedValue([PLACE]);
    const res = await routes.places.POST(request("/api/places", { query: "Delhi" }));
    await expect(res.json()).resolves.toEqual({ places: [PLACE] });
  });

  it("read air for a place", async () => {
    service.air.mockResolvedValue(makeAir());
    const res = await routes.air.POST(request("/api/air", { place: PLACE }));
    expect(res.status).toBe(200);
    expect(service.air.mock.calls[0]?.[0]).toEqual(PLACE);
  });

  it("generate and refine plans", async () => {
    service.plan.mockResolvedValue(makeResponse());
    service.refine.mockResolvedValue(makeResponse());
    expect((await routes.plan.POST(request("/api/plan", { intake: makeIntake() }))).status).toBe(
      200,
    );
    const refined = await routes.refine.POST(
      request("/api/refine", { intake: makeIntake(), plan: makePlan(), instruction: "No car" }),
    );
    expect(refined.status).toBe(200);
    expect(routes.plan.maxDuration).toBe(60);
    expect(routes.refine.maxDuration).toBe(60);
  });

  it("answer 405 to every other method", () => {
    for (const route of Object.values(routes)) {
      for (const method of [route.GET, route.PUT, route.PATCH, route.DELETE, route.OPTIONS]) {
        const res = method();
        expect(res.status).toBe(405);
        expect(res.headers.get("Allow")).toBe("POST");
      }
    }
  });
});
