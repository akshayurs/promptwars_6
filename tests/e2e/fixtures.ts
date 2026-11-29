import { test as base, expect, type Page, type Route } from "@playwright/test";

import { STORAGE_KEY } from "../../lib/constants";
import type { StoredWorkspace } from "../../lib/schema/workspace";
import { makeAir, makeResponse, PLACE } from "../fixtures";

export { expect };
export { makeWorkspace } from "../fixtures";

export const test = base;

const fulfilJson = (route: Route, body: unknown, status = 200): Promise<void> =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/** Intercepts every API call in the browser with fixture responses; returns the request log. */
export const mockApi = async (page: Page): Promise<Array<{ path: string; body: unknown }>> => {
  const calls: Array<{ path: string; body: unknown }> = [];
  await page.route("**/api/*", async (route) => {
    const path = new URL(route.request().url()).pathname;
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

/** Writes a saved workspace before any page script runs. */
export const seedWorkspace = async (page: Page, workspace: StoredWorkspace): Promise<void> => {
  await page.addInitScript(
    ([key, value]) => {
      window.localStorage.setItem(key, value);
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
