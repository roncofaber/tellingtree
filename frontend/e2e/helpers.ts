import { expect, type Page } from "@playwright/test";

export const USER = { username: "e2e", password: "Password123", email: "e2e@example.com" };

export async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Username").fill(USER.username);
  await page.getByLabel("Password").fill(USER.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

/** Create a tree and stay on its page. */
export async function createTree(page: Page, name: string) {
  await page.getByRole("button", { name: /new tree/i }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByRole("button", { name: /^create/i }).click();
  await expect(page).toHaveURL(/\/trees\/[^/]+$/);
}
