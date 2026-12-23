import { expect, test } from "@playwright/test";
import { PANEL_UP_ENV } from "./ports.ts";

function panelUrl(): string {
  const url = process.env[PANEL_UP_ENV];
  if (!url)
    throw new Error(`${PANEL_UP_ENV} is not set: run the tests with \`npm run test:browser\``);
  return url;
}

test("AC2 and AC3: new entry shows the hidden panel in the right half of the content", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto(panelUrl());
  const entry = page.locator("main.panel #new-entry");
  await expect(entry).toBeHidden();

  await page.getByRole("link", { name: "new entry", exact: true }).click();
  await expect(entry).toBeVisible();
  await expect(entry).toHaveText("Hello, World");

  const box = await entry.boundingBox();
  const panel = await page.locator("main.panel").boundingBox();
  if (!box || !panel) throw new Error("missing bounding box");
  expect(box.x).toBeGreaterThanOrEqual(panel.x + panel.width / 2 - 1);
  expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width + 1);
});

test("AC4: new entry and Eventos replace each other", async ({ page }) => {
  await page.goto(panelUrl());
  const entry = page.locator("#new-entry");
  const events = page.locator("#events");
  const entryLink = page.getByRole("link", { name: "new entry", exact: true });

  await entryLink.click();
  await expect(entry).toBeVisible();
  await expect(events).toBeHidden();

  await page.getByRole("link", { name: "Eventos", exact: true }).click();
  await expect(events).toBeVisible();
  await expect(entry).toBeHidden();

  await entryLink.click();
  await expect(entry).toBeVisible();
  await expect(events).toBeHidden();
});

test("AC3: no horizontal overflow on a narrow viewport with the panel open", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(panelUrl());
  await page.getByRole("link", { name: "new entry", exact: true }).click();
  await expect(page.locator("#new-entry")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
