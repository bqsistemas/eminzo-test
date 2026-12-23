import { expect, test } from "@playwright/test";
import { PANEL_UP_ENV } from "./ports.ts";

function panelUrl(): string {
  const url = process.env[PANEL_UP_ENV];
  if (!url)
    throw new Error(`${PANEL_UP_ENV} is not set: run the tests with \`npm run test:browser\``);
  return url;
}

test("AC4: Samuel is hidden on load and its link shows it in the right half of the panel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto(panelUrl());
  const samuel = page.locator("#samuel");
  await expect(samuel).toBeHidden();

  await page.getByRole("link", { name: "Samuel", exact: true }).click();
  await expect(samuel).toBeVisible();
  await expect(samuel).toHaveText("Bienvenido Samuel");

  const box = await samuel.boundingBox();
  const panel = await page.locator("main.panel").boundingBox();
  if (!box || !panel) throw new Error("missing bounding box");
  expect(box.x).toBeGreaterThanOrEqual(panel.x + panel.width / 2 - 1);
  expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width + 1);
});

test("AC3: Samuel and Eventos replace each other, only the targeted block shows", async ({
  page,
}) => {
  await page.goto(panelUrl());
  await page.getByRole("link", { name: "Eventos" }).click();
  await expect(page.locator("#events")).toBeVisible();
  await expect(page.locator("#samuel")).toBeHidden();

  await page.getByRole("link", { name: "Samuel", exact: true }).click();
  await expect(page.locator("#samuel")).toBeVisible();
  await expect(page.locator("#events")).toBeHidden();
});

test("AC3: no horizontal overflow on a narrow viewport with Samuel open", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(panelUrl());
  await page.getByRole("link", { name: "Samuel", exact: true }).click();
  await expect(page.locator("#samuel")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
