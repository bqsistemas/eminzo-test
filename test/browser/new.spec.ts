import { expect, test } from "@playwright/test";
import { PANEL_UP_ENV } from "./ports.ts";

function panelUrl(): string {
  const url = process.env[PANEL_UP_ENV];
  if (!url)
    throw new Error(`${PANEL_UP_ENV} is not set: run the tests with \`npm run test:browser\``);
  return url;
}

test("AC4: #new is hidden on load and the Nuevo link shows it", async ({ page }) => {
  await page.goto(panelUrl());
  const block = page.locator("#new");
  await expect(block).toBeHidden();

  await page.getByRole("link", { name: "Nuevo", exact: true }).click();
  await expect(block).toBeVisible();
  await expect(block).toHaveText("Hola mundo");
});

test("AC3: Nuevo, Eventos and Samuel replace each other, only the targeted block shows", async ({
  page,
}) => {
  await page.goto(panelUrl());
  const blocks = { Eventos: "#events", Samuel: "#samuel", Nuevo: "#new" };
  for (const [name, shown] of Object.entries(blocks)) {
    await page.getByRole("link", { name, exact: true }).click();
    for (const id of Object.values(blocks)) {
      await expect(page.locator(id)).toBeVisible({ visible: id === shown });
    }
  }
});

test("AC3: no horizontal overflow on a narrow viewport with Nuevo open", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(panelUrl());
  await page.getByRole("link", { name: "Nuevo", exact: true }).click();
  await expect(page.locator("#new")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
