import { expect, test } from "@playwright/test";

import { apiError, mockApiBaseline, mockSuccessfulLogin } from "./helpers";

// End-to-end coverage of the authentication gateway — the single most critical
// flow in the dashboard. The backend is mocked at the network boundary.
test.describe("Login flow", () => {
  test.beforeEach(async ({ page }) => {
    await mockApiBaseline(page);
  });

  test("unauthenticated visitors are redirected to the login page", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("textbox", { name: "Email" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("shows an error message on invalid credentials", async ({ page }) => {
    await page.route("**/api/v1/auth/login", (route) =>
      apiError(route, 401, "invalid_credentials", "Invalid email or password"),
    );

    await page.goto("/login");
    await page.getByRole("textbox", { name: "Email" }).fill("wrong@clinic.test");
    await page.getByLabel("Password", { exact: true }).fill("badpassword");
    await page.getByRole("button", { name: "Sign in" }).click();

    const alert = page.getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("Invalid email or password");
    // Still on the login page — no session was established.
    await expect(page).toHaveURL(/\/login$/);
  });

  test("signs in with valid credentials and leaves the login page", async ({ page }) => {
    await mockSuccessfulLogin(page);

    await page.goto("/login");
    await page.getByRole("textbox", { name: "Email" }).fill("admin@clinic.test");
    await page.getByLabel("Password", { exact: true }).fill("correct-password");
    await page.getByRole("button", { name: "Sign in" }).click();

    // On success the app navigates to the dashboard root and the login form
    // is no longer present.
    await page.waitForURL("http://localhost:5173/");
    await expect(page.getByRole("button", { name: "Sign in" })).toHaveCount(0);
  });

  test("the email field is required (native validation blocks submit)", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Sign in" }).click();
    // The required email input stays invalid and we remain on the login page.
    await expect(page).toHaveURL(/\/login$/);
    const email = page.getByRole("textbox", { name: "Email" });
    const invalid = await email.evaluate(
      (el: HTMLInputElement) => !el.validity.valid,
    );
    expect(invalid).toBe(true);
  });
});
