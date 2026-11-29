import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi, type MockInstance } from "vitest";

let consoleErrors: MockInstance<typeof console.error>;

beforeEach(() => {
  // Network is off by default: a test that needs fetch must stub it explicitly.
  vi.stubGlobal("fetch", () => {
    throw new Error("Unstubbed fetch call: stub fetch in the test that needs it");
  });
  consoleErrors = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  const calls = consoleErrors.mock.calls.map((args) => args.map(String).join(" "));
  if (typeof window !== "undefined") {
    cleanup();
    window.localStorage.clear();
  }
  if (calls.length > 0) {
    throw new Error(
      `console.error (including React act warnings) was called:\n${calls.join("\n")}`,
    );
  }
});
