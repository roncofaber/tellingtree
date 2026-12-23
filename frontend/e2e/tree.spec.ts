import { expect, test } from "@playwright/test";
import { createTree, login } from "./helpers";

test.beforeEach(async ({ page }) => { await login(page); });

test("the session survives a reload", async ({ page }) => {
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your Trees" })).toBeVisible();
});

test("a person keeps a date without a day, and a photo", async ({ page }) => {
  await createTree(page, "People");
  await page.goto(`${page.url()}/people`);
  await page.getByRole("button", { name: /add person/i }).first().click();
  const dialog = page.getByRole("dialog");
  const names = dialog.getByRole("group", { name: "Names" }).getByRole("textbox");
  await names.nth(0).fill("Ada");
  await names.nth(1).fill("Rossi");
  await dialog.getByLabel("Year").first().fill("1900");
  await dialog.getByLabel("Month").first().click();
  await page.getByRole("option", { name: "May" }).click();
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("link", { name: "Ada Rossi" }).first().click();
  await expect(page.getByText("b. May 1900")).toBeVisible();

  const png = await page.screenshot();
  await page.locator("input[type=file]").first().setInputFiles({ name: "ada.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: "Use photo" }).click();
  await expect(page.getByText("Profile picture updated")).toBeVisible();
  await page.reload();
  const photo = page.getByTitle("Change photo").locator("img");
  await expect(photo).toHaveJSProperty("naturalWidth", 400);
});

test("a story is saved, and leaving an edited one asks first", async ({ page }) => {
  await createTree(page, "Stories");
  await page.goto(`${page.url()}/stories`);
  await page.getByRole("button", { name: "+ New Story" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").first().fill("The crossing");
  await dialog.locator("[contenteditable=true]").click();
  await page.keyboard.type("They left in spring.");
  await dialog.getByRole("button", { name: "Save Story" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("link", { name: "The crossing" }).first().click();
  await expect(page.getByText("They left in spring.")).toBeVisible();

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.locator("[contenteditable=true]").click();
  await page.keyboard.type("Again. ");
  await page.getByRole("link", { name: "Dashboard" }).first().click();
  await expect(page.getByText("Discard changes?")).toBeVisible();
});

test("a deleted person shows up in a trash that was already open before", async ({ page }) => {
  await createTree(page, "Trash");
  await page.getByRole("tab", { name: "People" }).click();
  await page.getByRole("button", { name: /add person/i }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("group", { name: "Names" }).getByRole("textbox").first().fill("Ada");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await expect(dialog).toBeHidden();
  const person = page.getByRole("link", { name: "Ada" }).first();
  await expect(person).toBeVisible();

  const openTrash = async () => {
    await page.getByTitle("Tree settings").click();
    await page.getByRole("tab", { name: "Data & Trash" }).click();
  };
  await openTrash();
  await expect(page.getByText("Trash is empty.")).toBeVisible();
  await page.goBack();

  await page.getByTitle("Delete").first().click();
  await page.getByRole("button", { name: "Move to trash" }).click();
  await expect(page.getByText("Person deleted")).toBeVisible();
  await openTrash();
  await expect(page.getByText("Ada", { exact: true })).toBeVisible();
});
