import { LIMITS } from "../../lib/constants";

import { expect, test } from "./fixtures";

const API_PATHS = ["/api/places", "/api/air", "/api/plan", "/api/refine"] as const;

// A distinct forwarded hop per request gives each check its own rate-limit bucket.
let clientCounter = 0;
const uniqueClient = (): Record<string, string> => {
  clientCounter += 1;
  return {
    "X-Forwarded-For": `10.${String(process.pid % 250)}.${String(Math.floor(clientCounter / 250))}.${String(clientCounter % 250)}`,
  };
};

test.describe("security headers and API guards", () => {
  test("pages carry hardened headers and a nonce CSP", async ({ request }) => {
    const headers = (await request.get("/")).headers();
    const csp = headers["content-security-policy"] ?? "";
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toMatch(/'nonce-[A-Za-z0-9+/=]+'/);
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["permissions-policy"]).toContain("geolocation=(self)");
    expect(headers["x-powered-by"]).toBeUndefined();
  });

  for (const path of API_PATHS) {
    test(`${path} rejects bad requests`, async ({ request }) => {
      const json = { "Content-Type": "application/json" };
      expect(
        (
          await request.post(path, {
            headers: { "Content-Type": "text/plain", ...uniqueClient() },
            data: "x",
          })
        ).status(),
      ).toBe(415);
      expect(
        (
          await request.post(path, { headers: { ...json, ...uniqueClient() }, data: "{not json" })
        ).status(),
      ).toBe(400);
      const invalid = await request.post(path, {
        headers: { ...json, ...uniqueClient() },
        data: "{}",
      });
      expect(invalid.status()).toBe(400);
      expect(await invalid.json()).toHaveProperty("issues");
      const huge = JSON.stringify({ padding: "x".repeat(LIMITS.requestBodyBytes + 1) });
      expect(
        (
          await request.post(path, { headers: { ...json, ...uniqueClient() }, data: huge })
        ).status(),
      ).toBe(413);
      expect(
        (
          await request.post(path, {
            headers: { ...json, Origin: "https://attacker.example" },
            data: "{}",
          })
        ).status(),
      ).toBe(403);
      const get = await request.get(path);
      expect(get.status()).toBe(405);
      expect(get.headers().allow).toBe("POST");
    });
  }
});
