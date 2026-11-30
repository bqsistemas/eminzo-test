import { expect, test } from "@playwright/test";
import { PANEL_UP_ENV } from "./ports.ts";

function panelUrl(): string {
  const url = process.env[PANEL_UP_ENV];
  if (!url)
    throw new Error(`${PANEL_UP_ENV} is not set: run the tests with \`npm run test:browser\``);
  return url;
}

test("AC-5: the sidebar link opens the page and the back link returns to the panel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto(panelUrl());
  await page.locator('nav.sidebar a[href$="related-repositories.html"]').click();
  await expect(page).toHaveURL(/\/related-repositories\.html$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.locator("h1")).toBeVisible();
  expect(await page.locator("li.repo").count()).toBeGreaterThanOrEqual(2);

  await page.getByRole("link", { name: "Volver al panel" }).click();
  await expect(page.locator("#service-status")).toBeVisible();
});

test("AC-6: no horizontal overflow at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const base = new URL(panelUrl());
  await page.goto(new URL("related-repositories.html", base).toString());
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
