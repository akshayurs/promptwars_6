import { describe, expect, it } from "vitest";

import { truncateAtWord } from "@/lib/text";

describe("truncateAtWord", () => {
  it("returns text at or under the limit unchanged", () => {
    expect(truncateAtWord("Run the purifier", 20)).toBe("Run the purifier");
    expect(truncateAtWord("seal gaps", 9)).toBe("seal gaps");
  });

  it("cuts at the last whole word and appends an ellipsis within the limit", () => {
    const text =
      "Keep windows shut during the evening smog peak and run the purifier on high all night";
    const result = truncateAtWord(text, 60);
    expect(result).toBe("Keep windows shut during the evening smog peak and run the…");
    expect(result.length).toBeLessThanOrEqual(60);
  });

  it("keeps a word that ends exactly at the cut", () => {
    expect(truncateAtWord("Seal the door gaps before dusk", 17)).toBe("Seal the door…");
  });

  it("drops trailing punctuation before the ellipsis", () => {
    expect(truncateAtWord("Masks, windows, purifier and more", 20)).toBe("Masks, windows…");
  });

  it("treats line breaks as word boundaries", () => {
    expect(truncateAtWord("Close the windows\nthen start the purifier", 21)).toBe(
      "Close the windows…",
    );
  });

  it("falls back to a hard cut when the last break would drop too much text", () => {
    const result = truncateAtWord(`Go ${"x".repeat(40)}`, 20);
    expect(result).toBe(`Go ${"x".repeat(16)}…`);
    expect(result).toHaveLength(20);
  });

  it("never returns more than the limit for text without spaces", () => {
    expect(truncateAtWord("x".repeat(900), 600)).toHaveLength(600);
  });
});
