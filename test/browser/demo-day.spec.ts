import { expect, test } from "@playwright/test";
import { PANEL_UP_ENV } from "./ports.ts";

function panelUrl(): string {
  const url = process.env[PANEL_UP_ENV];
  if (!url)
    throw new Error(`${PANEL_UP_ENV} is not set: run the tests with \`npm run test:browser\``);
  return url;
}

test("AC-6: the sidebar opens Demo Day with the fixed date and the back link returns", async ({
  page,
}) => {
  await page.clock.install({ time: new Date(2026, 11, 10, 12, 0, 0) });
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto(panelUrl());
  await page.locator('nav.sidebar a[href$="demo-day.html"]').click();
  await expect(page).toHaveURL(/\/demo-day\.html$/);
  await expect(page.locator("#demo-day-date")).toContainText("10 de diciembre de 2026");

  await page.getByRole("link", { name: "Volver al panel" }).click();
  await expect(page.locator("#service-status")).toBeVisible();
});
