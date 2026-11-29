import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { expect, failApi, makeWorkspace, mockApi, seedWorkspace, test } from "./fixtures";

const TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"];
const TABS = ["Today's routine", "Indoor air", "Swaps and impact", "Health", "Community"] as const;

const expectNoViolations = async (page: Page): Promise<void> => {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const report = violations
    .map((violation) => {
      const targets = violation.nodes.map((node) => "  " + node.target.join(" ")).join("\n");
      return `${violation.id}: ${violation.help}\n${targets}`;
    })
    .join("\n");
  expect(violations, report).toEqual([]);
};

test.describe("accessibility", () => {
  test("intake page", async ({ page }) => {
    await page.goto("/");
    await expectNoViolations(page);
  });

  test("intake with errors and place matches", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await page.getByLabel("Town or city").fill("Delhi");
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page.getByRole("radio").first()).toBeVisible();
    await page.getByRole("button", { name: "Get my clean-air plan" }).click();
    await expect(page.getByRole("heading", { name: "Please fix the following" })).toBeVisible();
    await expectNoViolations(page);
  });

  for (const tab of TABS) {
    test(`workspace ${tab} tab`, async ({ page }) => {
      await seedWorkspace(page, makeWorkspace());
      await page.goto("/plan");
      await page.getByRole("tab", { name: tab }).click();
      await expect(page.getByRole("tab", { name: tab })).toHaveAttribute("aria-selected", "true");
      await expectNoViolations(page);
    });
  }

  test("summary page", async ({ page }) => {
    await seedWorkspace(page, makeWorkspace());
    await page.goto("/plan/summary");
    await expectNoViolations(page);
  });

  test("not found page", async ({ page, guard }) => {
    guard.allow(/404/);
    await page.goto("/missing-page");
    await expectNoViolations(page);
  });

  test("refine failure message", async ({ page, guard }) => {
    guard.allow(/504/);
    await mockApi(page);
    await failApi(page, {
      path: "/api/refine",
      status: 504,
      error: "The planner took too long. Try again.",
    });
    await seedWorkspace(page, makeWorkspace());
    await page.goto("/plan");
    await page.getByLabel(/What changed/).fill("I must drive on Tuesdays");
    await page.getByRole("button", { name: "Update plan" }).click();
    await expect(page.getByText("The planner took too long. Try again.")).toBeVisible();
    await expectNoViolations(page);
  });

  const ADAPTATIONS = [
    ["dark colour scheme", { colorScheme: "dark" }],
    ["forced colours", { forcedColors: "active" }],
  ] as const;

  for (const [name, media] of ADAPTATIONS) {
    test(`intake, plan and summary pass axe in ${name}`, async ({ page }) => {
      await seedWorkspace(page, makeWorkspace());
      await page.emulateMedia(media);
      for (const path of ["/", "/plan", "/plan/summary"]) {
        await page.goto(path);
        await expectNoViolations(page);
      }
    });
  }
});
