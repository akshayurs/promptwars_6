import { describe, expect, it } from "vitest";

import { browserStorage } from "@/lib/storage";

describe("browserStorage on the server", () => {
  it("is null without a window", () => {
    expect(browserStorage()).toBeNull();
  });
});
