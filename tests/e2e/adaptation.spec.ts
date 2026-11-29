import type { Page } from "@playwright/test";

import { expect, makeWorkspace, mockApi, seedWorkspace, test } from "./fixtures";

const PAGES = ["/", "/plan", "/plan/summary", "/methodology", "/accessibility"] as const;

const tabUntil = async (page: Page, isTarget: () => Promise<boolean>): Promise<void> => {
  for (let step = 0; step < 40; step += 1) {
    await page.keyboard.press("Tab");
    if (await isTarget()) {
      return;
    }
  }
  throw new Error("Keyboard focus never reached the target");
};

const focusedRole = (page: Page, role: string): (() => Promise<boolean>) => {
  return () =>
    page.evaluate((expected) => document.activeElement?.getAttribute("role") === expected, role);
};

test.describe("keyboard, reflow and motion", () => {
  // The app reads the real navigation timing to keep the skip link as the first Tab stop.
  test.describe("with the real clock", () => {
    test.use({ frozenClock: false });

    test("keyboard only: skip link, place choice, submit and arrival on the plan", async ({
      page,
    }) => {
      await mockApi(page);
      await page.goto("/");
      await page.keyboard.press("Tab");
      const skipLink = page.getByRole("link", { name: /skip to main content/i });
      await expect(skipLink).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("main")).toBeFocused();

      await page.keyboard.press("Tab");
      await expect(page.getByLabel("Town or city")).toBeFocused();
      await page.keyboard.type("Delhi");
      await page.keyboard.press("Enter");
      await expect(page.getByRole("radio").first()).toBeVisible();
      await tabUntil(page, () =>
        page.evaluate(() => document.activeElement?.getAttribute("type") === "radio"),
      );
      await page.keyboard.press("Space");
      await expect(page.getByText(/^Selected:/)).toBeVisible();
      await tabUntil(page, () =>
        page.evaluate(() => document.activeElement?.textContent === "Get my clean-air plan"),
      );
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/plan$/);
      await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    });
  });

  test("keyboard only: arrow keys move between plan tabs", async ({ page }) => {
    await seedWorkspace(page, makeWorkspace());
    await page.goto("/plan");
    await tabUntil(page, focusedRole(page, "tab"));
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "Indoor air" })).toBeFocused();
    await expect(page.getByRole("tab", { name: "Indoor air" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  for (const path of PAGES) {
    test(`${path} reflows at 320px without horizontal scrolling`, async ({ page }) => {
      await seedWorkspace(page, makeWorkspace());
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(path);
      const overflow = await page.evaluate(() => {
        const root = document.scrollingElement ?? document.documentElement;
        return root.scrollWidth - root.clientWidth;
      });
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test("reduced motion leaves nothing animating", async ({ page }) => {
    await seedWorkspace(page, makeWorkspace());
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/plan");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const running = await page.evaluate(
      () =>
        document.getAnimations().filter((animation) => animation.playState === "running").length,
    );
    expect(running).toBe(0);
  });
});
