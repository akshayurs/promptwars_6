import { LIMITS } from "../../lib/constants";

import { expect, test } from "./fixtures";

const API_PATHS = ["/api/places", "/api/air", "/api/plan", "/api/refine"] as const;
// Comfortably above the model route bucket (API.modelRateLimit.capacity).
const MODEL_BURST = 25;
const JSON_HEADERS = { "Content-Type": "application/json" };

// The e2e server trusts X-Forwarded-For (see playwright.config.ts), so a distinct address per
// request gives each check its own rate-limit bucket.
let clientCounter = 0;
const uniqueClient = (): Record<string, string> => {
  clientCounter += 1;
  const high = String(Math.floor(clientCounter / 250) % 250);
  return { "X-Forwarded-For": `198.51.${high}.${String(clientCounter % 250)}` };
};

test.describe("security headers", () => {
  test("pages carry a nonce CSP that forbids framing", async ({ request }) => {
    const csp = (await request.get("/")).headers()["content-security-policy"] ?? "";
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toMatch(/'nonce-[A-Za-z0-9+/=]+'/);
  });

  test("pages carry every hardening header from the Next config", async ({ request }) => {
    const headers = (await request.get("/")).headers();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["strict-transport-security"]).toContain("max-age=63072000");
    expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
    expect(headers["cross-origin-resource-policy"]).toBe("same-origin");
    expect(headers["x-permitted-cross-domain-policies"]).toBe("none");
    expect(headers["permissions-policy"]).toContain("geolocation=(self)");
    expect(headers["x-powered-by"]).toBeUndefined();
  });

  test("API responses are never cached", async ({ request }) => {
    const response = await request.post("/api/places", {
      headers: { ...JSON_HEADERS, ...uniqueClient() },
      data: "{}",
    });
    expect(response.headers()["cache-control"]).toContain("no-store");
  });
});

test.describe("API guards", () => {
  for (const path of API_PATHS) {
    test.describe(path, () => {
      test("rejects a non-JSON media type with 415", async ({ request }) => {
        const response = await request.post(path, {
          headers: { "Content-Type": "text/plain", ...uniqueClient() },
          data: "x",
        });
        expect(response.status()).toBe(415);
      });

      test("rejects malformed JSON with 400", async ({ request }) => {
        const response = await request.post(path, {
          headers: { ...JSON_HEADERS, ...uniqueClient() },
          data: "{not json",
        });
        expect(response.status()).toBe(400);
      });

      test("rejects a schema-invalid body with 400 and field issues", async ({ request }) => {
        const response = await request.post(path, {
          headers: { ...JSON_HEADERS, ...uniqueClient() },
          data: "{}",
        });
        expect(response.status()).toBe(400);
        expect(await response.json()).toHaveProperty("issues");
      });

      test("rejects an oversized body with 413", async ({ request }) => {
        const huge = JSON.stringify({ padding: "x".repeat(LIMITS.requestBodyBytes + 1) });
        const response = await request.post(path, {
          headers: { ...JSON_HEADERS, ...uniqueClient() },
          data: huge,
        });
        expect(response.status()).toBe(413);
      });

      test("rejects a cross-site origin with 403", async ({ request }) => {
        const response = await request.post(path, {
          headers: { ...JSON_HEADERS, ...uniqueClient(), Origin: "https://attacker.example" },
          data: "{}",
        });
        expect(response.status()).toBe(403);
      });

      test("answers GET with 405 and Allow: POST", async ({ request }) => {
        const response = await request.get(path);
        expect(response.status()).toBe(405);
        expect(response.headers().allow).toBe("POST");
      });
    });
  }

  test("a client that exhausts the model limit gets 429 with Retry-After", async ({ request }) => {
    const headers = { ...JSON_HEADERS, ...uniqueClient() };
    const responses = [];
    for (let attempt = 0; attempt < MODEL_BURST; attempt += 1) {
      responses.push(await request.post("/api/plan", { headers, data: "{}" }));
    }
    const limited = responses.find((response) => response.status() === 429);
    expect(limited, "no 429 in the burst").toBeDefined();
    expect(Number(limited?.headers()["retry-after"])).toBeGreaterThan(0);
  });

  test("a CSP violation report reaches the real route and is accepted", async ({ request }) => {
    const report = {
      "csp-report": {
        "violated-directive": "img-src",
        "blocked-uri": "https://example.test/x.png",
      },
    };
    const response = await request.post("/api/csp-report", {
      headers: { "Content-Type": "application/csp-report", ...uniqueClient() },
      data: JSON.stringify(report),
    });
    expect(response.status()).toBe(204);
  });
});
