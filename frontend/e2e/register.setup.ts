import { expect, test } from "@playwright/test";
import { USER } from "./helpers";

test("the first user registers and is signed in", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Email").fill(USER.email);
  await page.getByLabel("Username").fill(USER.username);
  await page.getByLabel("Password", { exact: true }).fill(USER.password);
  await page.getByLabel("Confirm password").fill(USER.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});
