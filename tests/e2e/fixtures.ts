import { expect, test as base, type Page, type Route } from "@playwright/test";

import { STORAGE_KEY } from "../../lib/constants";
import type { StoredWorkspace } from "../../lib/schema/workspace";
import { makeAir, makeResponse, PLACE } from "../fixtures";
import { FIXED_NOW } from "../unit/clock";

export { expect };
export { makeWorkspace } from "../fixtures";

type Guard = {
  /** Tolerates expected console noise (for example a deliberate 404) for the current test. */
  allow: (pattern: RegExp) => void;
};

type BrowserWindow = { reportCsp: (detail: string) => void };

/**
 * Every test fails on console errors, uncaught page errors and CSP violations, so a regression in
 * the nonce CSP or a swallowed runtime error cannot pass silently.
 */
type Options = { frozenClock: boolean };

export const test = base.extend<{ guard: Guard } & Options>({
  /** Off only where a test needs the browser's real clock (navigation timing). */
  frozenClock: [true, { option: true }],
  guard: [
    async ({ page, frozenClock }, use) => {
      // Same instant as the seeded fixtures, so saved workspaces never age out of storage.
      if (frozenClock) {
        await page.clock.setFixedTime(FIXED_NOW);
      }
      const problems: string[] = [];
      const allowed: RegExp[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") {
          problems.push(`console.error: ${message.text()}`);
        }
      });
      page.on("pageerror", (error) => {
        problems.push(`pageerror: ${error.message}`);
      });
      await page.exposeFunction("reportCsp", (detail: string) => {
        problems.push(`CSP violation: ${detail}`);
      });
      await page.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", (event) => {
          const { reportCsp } = window as unknown as BrowserWindow;
          reportCsp(`${event.violatedDirective} blocked ${event.blockedURI}`);
        });
      });
      await use({
        allow: (pattern) => {
          allowed.push(pattern);
        },
      });
      const unexpected = problems.filter((problem) => !allowed.some((re) => re.test(problem)));
      expect(unexpected, "console errors, page errors or CSP violations").toEqual([]);
    },
    { auto: true },
  ],
});

const fulfilJson = (route: Route, body: unknown, status = 200): Promise<void> =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/** Intercepts every API call in the browser with fixture responses; returns the request log. */
export const mockApi = async (page: Page): Promise<Array<{ path: string; body: unknown }>> => {
  const calls: Array<{ path: string; body: unknown }> = [];
  await page.route("**/api/*", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/csp-report") {
      await route.continue();
      return;
    }
    calls.push({ path, body: route.request().postDataJSON() as unknown });
    const bodies: Record<string, unknown> = {
      "/api/places": {
        places: [
          PLACE,
          { ...PLACE, label: "Delhi, New York, United States", latitude: 42.28, longitude: -74.92 },
        ],
      },
      "/api/air": makeAir({ fetchedAt: "2029-06-01T12:00:00.000Z" }),
      "/api/plan": makeResponse(),
      "/api/refine": makeResponse(),
    };
    await fulfilJson(route, bodies[path] ?? { error: "Not found" }, path in bodies ? 200 : 404);
  });
  return calls;
};

/** Fails one API path with an error status and message; other paths keep their fixtures. */
type ApiFailure = { path: string; status: number; error: string };

export const failApi = async (page: Page, { path, status, error }: ApiFailure): Promise<void> => {
  await page.route(`**${path}`, (route) => fulfilJson(route, { error }, status));
};

/** Writes a saved workspace before any page script runs; a later save in the page wins on reload. */
export const seedWorkspace = async (page: Page, workspace: StoredWorkspace): Promise<void> => {
  await page.addInitScript(
    ([key, value]) => {
      if (window.localStorage.getItem(key) === null) {
        window.localStorage.setItem(key, value);
      }
    },
    [STORAGE_KEY, JSON.stringify(workspace)] as const,
  );
};

/** Completes the intake with a searched place and a car commute. */
export const fillIntake = async (page: Page): Promise<void> => {
  await page.getByLabel("Town or city").fill("Delhi");
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("radio", { name: PLACE.label }).check();
  await page.getByLabel("Children under 12").fill("1");
  await page.getByLabel("Work or college commute").selectOption("car-petrol");
  await page.getByLabel("One way (km)").fill("12");
  await page.getByLabel("Days a week").fill("5");
};
