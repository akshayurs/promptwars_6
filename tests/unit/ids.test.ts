import { describe, expect, it } from "vitest";

import { randomId } from "@/lib/ids";

describe("randomId", () => {
  it("returns distinct v4 UUIDs", () => {
    const first = randomId();
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(randomId()).not.toBe(first);
  });
});
