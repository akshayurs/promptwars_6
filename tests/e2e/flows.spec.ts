import { readFile } from "node:fs/promises";

import { StoredWorkspaceSchema } from "../../lib/schema/workspace";
import { PLACE } from "../fixtures";

import { expect, fillIntake, makeWorkspace, mockApi, seedWorkspace, test } from "./fixtures";

test.describe("clean-air plan journey", () => {
  test("intake to plan: live air, routine exposure, commitments and tally", async ({ page }) => {
    const calls = await mockApi(page);
    await page.goto("/");
    await fillIntake(page);
    await page.getByRole("button", { name: "Get my clean-air plan" }).click();
    await expect(page).toHaveURL(/\/plan$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Very unhealthy air today");
    const planCall = calls.find((call) => call.path === "/api/plan");
    expect(planCall?.body).toMatchObject({
      intake: { travel: { commuteMode: "car-petrol", commuteKm: 12 } },
    });

    await expect(page.getByRole("heading", { name: /US AQI\s*228/ })).toContainText(
      "Very unhealthy",
    );
    await expect(page.getByText("Stagnant air")).toBeVisible();
    await expect(page.getByText(/68% less than/)).toBeVisible();

    await page.getByRole("tab", { name: "Swaps and impact" }).click();
    await expect(page.getByText("Calculated")).toBeVisible();
    await page.getByRole("checkbox", { name: /Metro three days a week/ }).check();
    await expect(page.getByText("504 kg CO₂e a year avoided")).toBeVisible();
  });

  test("validation errors are summarised and linked", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Get my clean-air plan" }).click();
    const summary = page
      .getByRole("alert")
      .filter({ has: page.getByRole("heading", { name: "Please fix the following" }) });
    await expect(summary).toBeFocused();
    await summary.getByRole("link", { name: /Choose your town/ }).click();
    await expect(page.getByLabel("Town or city")).toBeFocused();
  });

  test("refine, undo and refresh the air", async ({ page }) => {
    const calls = await mockApi(page);
    await seedWorkspace(page, makeWorkspace());
    await page.goto("/plan");
    await page.getByLabel(/What changed/).fill("I must drive on Tuesdays");
    await page.getByRole("button", { name: "Update plan" }).click();
    await expect(page.getByText(/Plan updated/)).toBeVisible();
    expect(calls.find((call) => call.path === "/api/refine")?.body).toMatchObject({
      instruction: "I must drive on Tuesdays",
    });
    await page.getByRole("button", { name: "Undo last update" }).click();
    await expect(page.getByText("Previous plan restored.")).toBeVisible();
    await page.getByRole("button", { name: "Refresh air data" }).click();
    await expect(page.getByText("Air data updated.")).toBeVisible();
  });

  test("summary prints, exports and clears", async ({ page }) => {
    await seedWorkspace(page, makeWorkspace());
    await page.goto("/plan/summary");
    await expect(page.getByRole("heading", { name: "Clean-air plan summary" })).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export JSON" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^clearair-delhi-.*\.json$/);
    const exported = StoredWorkspaceSchema.parse(
      JSON.parse(await readFile(await file.path(), "utf8")),
    );
    expect(exported.intake.place.label).toBe(PLACE.label);
    await page.emulateMedia({ media: "print" });
    await expect(page.getByRole("button", { name: "Print" })).toBeHidden();
    await page.emulateMedia({ media: "screen" });
    await page.getByRole("button", { name: "Clear saved plan" }).click();
    await page.getByRole("button", { name: "Confirm: delete saved plan" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("an empty browser points back to the intake", async ({ page }) => {
    await page.goto("/plan");
    await expect(page.getByRole("heading", { name: "No plan yet" })).toBeVisible();
  });
});
