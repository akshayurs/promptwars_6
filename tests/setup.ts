import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi, type MockInstance } from "vitest";

let consoleErrors: MockInstance<typeof console.error>;
let consoleWarnings: MockInstance<typeof console.warn>;

beforeEach(() => {
  // Network is off by default: a test that needs fetch must stub it explicitly.
  vi.stubGlobal("fetch", () => {
    throw new Error("Unstubbed fetch call: stub fetch in the test that needs it");
  });
  consoleErrors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  consoleWarnings = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

const logged = (spy: MockInstance<typeof console.error>): string[] =>
  spy.mock.calls.map((args) => args.map(String).join(" "));

afterEach(() => {
  const errors = logged(consoleErrors);
  const warnings = logged(consoleWarnings);
  if (typeof window !== "undefined") {
    cleanup();
    window.localStorage.clear();
  }
  // A test that expects console output spies on it itself, which replaces these spies.
  if (errors.length > 0 || warnings.length > 0) {
    throw new Error(
      `Unexpected console output (React act warnings included):\n${[...errors, ...warnings].join("\n")}`,
    );
  }
});
