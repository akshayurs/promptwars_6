import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { aqiCategory } from "@/lib/aqi";
import { roundCoordinate } from "@/lib/geo";
import { readJsonBody } from "@/lib/http";
import { sanitizeText } from "@/lib/sanitize";
import { truncateAtWord } from "@/lib/text";

// Control characters and bidirectional/invisible formatting marks that must never survive.
const FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/u;

describe("sanitizeText properties", () => {
  it.each([{ multiline: false }, { multiline: true }])(
    "is idempotent and leaves no control characters (%o)",
    (options) => {
      fc.assert(
        fc.property(fc.string({ unit: "binary" }), (value) => {
          const once = sanitizeText(value, options);
          expect(sanitizeText(once, options)).toBe(once);
          expect(FORBIDDEN.test(once)).toBe(false);
        }),
      );
    },
  );
});

describe("readJsonBody properties", () => {
  const post = (body: Uint8Array): Request =>
    new Request("https://example.test/api", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: Uint8Array.from(body),
    });

  it("never accepts more bytes than the cap and never throws", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uint8Array({ maxLength: 300 }),
        fc.integer({ min: 1, max: 200 }),
        async (bytes, cap) => {
          const result = await readJsonBody(post(bytes), cap);
          expect(result.ok && bytes.length > cap).toBe(false);
        },
      ),
    );
  });
});

describe("aqiCategory properties", () => {
  const ORDER = ["good", "moderate", "sensitive", "unhealthy", "very-unhealthy", "hazardous"];

  it("never gets less severe as the reading rises", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -50, max: 1000, noNaN: true }),
        fc.double({ min: -50, max: 1000, noNaN: true }),
        (a, b) => {
          const [low, high] = a <= b ? [a, b] : [b, a];
          expect(ORDER.indexOf(aqiCategory(low).level)).toBeLessThanOrEqual(
            ORDER.indexOf(aqiCategory(high).level),
          );
        },
      ),
    );
  });
});

describe("roundCoordinate properties", () => {
  it("is idempotent", () => {
    fc.assert(
      fc.property(fc.double({ min: -180, max: 180, noNaN: true }), (value) => {
        const once = roundCoordinate(value);
        expect(roundCoordinate(once)).toBe(once);
      }),
    );
  });
});

describe("truncateAtWord properties", () => {
  it("never exceeds the limit", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 400 }), fc.integer({ min: 1, max: 300 }), (text, max) => {
        expect(truncateAtWord(text, max).length).toBeLessThanOrEqual(max);
      }),
    );
  });
});
