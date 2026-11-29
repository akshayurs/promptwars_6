import { beforeEach, describe, expect, it, vi } from "vitest";

import { createConcurrencyLimiter } from "@/lib/concurrencyLimit";
import { createLogger } from "@/lib/logger";
import { createRateLimiter } from "@/lib/rateLimit";
import type { AirService, PlanService } from "@/lib/service";

import { makeAir, makeIntake, makePlan, makeResponse, PLACE } from "../fixtures";

const { service, guards } = vi.hoisted(() => ({
  service: {
    places: vi.fn<AirService["places"]>(),
    air: vi.fn<AirService["air"]>(),
    plan: vi.fn<PlanService["plan"]>(),
    refine: vi.fn<PlanService["refine"]>(),
  },
  guards: () => ({
    identify: () => "client",
    limiter: createRateLimiter({ capacity: 100, refillPerSecond: 1, maxKeys: 10 }),
    unidentifiedLimiter: createRateLimiter({ capacity: 1, refillPerSecond: 1, maxKeys: 1 }),
    inFlight: createConcurrencyLimiter(2),
    logger: createLogger(() => undefined),
  }),
}));

vi.mock("@/lib/api/deps", () => ({
  airService: service,
  dataGuards: guards(),
  cspReportDependencies: guards(),
}));

vi.mock("@/lib/api/modelDeps", () => ({ planService: service, modelGuards: guards() }));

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

const contextArgument = expect.objectContaining({
  signal: expect.any(AbortSignal) as AbortSignal,
  correlationId: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
  deadline: expect.any(Number) as number,
}) as unknown;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("API route handlers", () => {
  it("returns the places the service found for the query", async () => {
    service.places.mockResolvedValue([PLACE]);
    const res = await routes.places.POST(request("/api/places", { query: "Delhi" }));
    await expect(res.json()).resolves.toEqual({ places: [PLACE] });
    expect(service.places).toHaveBeenCalledWith("Delhi", contextArgument);
  });

  it("returns the air snapshot for the parsed place", async () => {
    service.air.mockResolvedValue(makeAir());
    const res = await routes.air.POST(request("/api/air", { place: PLACE }));
    await expect(res.json()).resolves.toEqual(makeAir());
    expect(service.air).toHaveBeenCalledWith(PLACE, contextArgument);
  });

  it("returns the generated plan for the parsed intake", async () => {
    service.plan.mockResolvedValue(makeResponse());
    const res = await routes.plan.POST(request("/api/plan", { intake: makeIntake() }));
    await expect(res.json()).resolves.toEqual(makeResponse());
    expect(service.plan).toHaveBeenCalledWith({ intake: makeIntake() }, contextArgument);
  });

  it("returns the refined plan for the parsed request", async () => {
    service.refine.mockResolvedValue(makeResponse());
    const body = { intake: makeIntake(), plan: makePlan(), instruction: "No car" };
    const res = await routes.refine.POST(request("/api/refine", body));
    await expect(res.json()).resolves.toEqual(makeResponse());
    expect(service.refine).toHaveBeenCalledWith(body, contextArgument);
  });

  it("gives model routes headroom beyond the request timeout", () => {
    expect(routes.plan.maxDuration).toBe(60);
    expect(routes.refine.maxDuration).toBe(60);
  });

  it.each(Object.entries(routes))(
    "%s answers 405 with Allow: POST to other methods",
    (_name, route) => {
      for (const method of [route.GET, route.PUT, route.PATCH, route.DELETE, route.OPTIONS]) {
        const res = method();
        expect(res.status).toBe(405);
        expect(res.headers.get("Allow")).toBe("POST");
      }
    },
  );
});
