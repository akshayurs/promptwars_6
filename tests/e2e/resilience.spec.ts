import {
  expect,
  failApi,
  fillIntake,
  makeWorkspace,
  mockApi,
  seedWorkspace,
  test,
} from "./fixtures";

test.describe("failures, device location and persistence", () => {
  test("a busy planning service shows its message and keeps the form for a retry", async ({
    page,
    guard,
  }) => {
    guard.allow(/Failed to load resource: the server responded with a status of 503/);
    await mockApi(page);
    await failApi(page, {
      path: "/api/plan",
      status: 503,
      error: "The planning service is busy. Try again in a minute.",
    });
    await page.goto("/");
    await fillIntake(page);
    await page.getByRole("button", { name: "Get my clean-air plan" }).click();
    await expect(
      page.getByText("The planning service is busy. Try again in a minute."),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByLabel("Children under 12")).toHaveValue("1");
    await expect(page.getByRole("button", { name: "Get my clean-air plan" })).toBeEnabled();
  });

  test("a refine timeout shows its message and leaves the plan untouched", async ({
    page,
    guard,
  }) => {
    guard.allow(/Failed to load resource: the server responded with a status of 504/);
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
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Very unhealthy air today");
    await expect(page.getByRole("button", { name: "Undo last update" })).toBeHidden();
  });

  test("cancelling a slow plan request keeps the form and says it was cancelled", async ({
    page,
  }) => {
    await mockApi(page);
    await page.route("**/api/plan", () => new Promise<void>(() => undefined));
    await page.goto("/");
    await fillIntake(page);
    await page.getByRole("button", { name: "Get my clean-air plan" }).click();
    await page.getByRole("button", { name: /cancel/i }).click();
    await expect(page.getByRole("status").filter({ hasText: /cancelled/i })).toBeVisible();
    await expect(page.getByLabel("Children under 12")).toHaveValue("1");
  });

  test("a rate-limited plan request shows the server message and can be retried", async ({
    page,
    guard,
  }) => {
    guard.allow(/Failed to load resource: the server responded with a status of 429/);
    await mockApi(page);
    await failApi(page, {
      path: "/api/plan",
      status: 429,
      error: "Too many requests. Please wait a moment and try again.",
    });
    await page.goto("/");
    await fillIntake(page);
    await page.getByRole("button", { name: "Get my clean-air plan" }).click();
    await expect(
      page.getByText("Too many requests. Please wait a moment and try again."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Get my clean-air plan" })).toBeEnabled();
  });

  test("device location fills the place with rounded coordinates", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 28.6139, longitude: 77.209 });
    await mockApi(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Use my current location" }).click();
    await expect(page.getByText("Using your current location.")).toBeVisible();
    await expect(page.getByText(/Current location \(28\.61, 77\.21\)/)).toBeVisible();
  });

  test("a denied location permission explains itself and offers search instead", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (_found, failed) => {
        failed?.({
          code: 1,
          message: "denied",
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
        });
      };
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Use my current location" }).click();
    await expect(
      page.getByText("Location permission was denied. Search for your town instead."),
    ).toBeVisible();
    await expect(page.getByLabel("Town or city")).toBeVisible();
  });

  test("a committed fix survives a reload", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await fillIntake(page);
    await page.getByRole("button", { name: "Get my clean-air plan" }).click();
    await expect(page).toHaveURL(/\/plan$/);
    await page.getByRole("tab", { name: "Swaps and impact" }).click();
    const commitment = page.getByRole("checkbox", { name: /Metro three days a week/ });
    await commitment.check();
    await page.reload();
    await page.getByRole("tab", { name: "Swaps and impact" }).click();
    await expect(commitment).toBeChecked();
  });
});
