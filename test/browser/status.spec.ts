import { expect, type Page, test } from "@playwright/test";
import { SERVICE_VERSION } from "../../src/shared/version.ts";
import { PANEL_DEGRADED_ENV, PANEL_DOWN_ENV, PANEL_UP_ENV } from "./ports.ts";

// Longer than the panel's own request timeout (DEFAULT_TIMEOUT_MS, 5 s), so the final state wins.
const FINAL_STATE_TIMEOUT_MS = 15_000;

function panelUrl(name: string): string {
  const url = process.env[name];
  if (!url) throw new Error(`${name} is not set: run the tests with \`npm run test:browser\``);
  return url;
}

test("AC-1: the panel shows the service as working when it is running", async ({ page }) => {
  await page.goto(panelUrl(PANEL_UP_ENV));
  const status = page.locator("#service-status");

  await expect(status).toBeVisible();
  await expect(status).toHaveAttribute("data-state", "working", {
    timeout: FINAL_STATE_TIMEOUT_MS,
  });
  await expect(status).toContainText("The service is working.");
  await expect(status).not.toContainText("unavailable");
});

test("AC-2: the panel shows the service as unavailable when it is down", async ({ page }) => {
  await page.goto(panelUrl(PANEL_DOWN_ENV));
  const status = page.locator("#service-status");

  await expect(status).toBeVisible();
  await expect(status).toHaveAttribute("data-state", "unavailable", {
    timeout: FINAL_STATE_TIMEOUT_MS,
  });
  await expect(status).toContainText("The service is unavailable.");
  await expect(status).not.toContainText("is working");
});

test("AC-6: the panel shows the service as degraded when it starts with SERVICE_DEGRADED=1", async ({
  page,
}) => {
  await page.goto(panelUrl(PANEL_DEGRADED_ENV));
  const status = page.locator("#service-status");

  await expect(status).toBeVisible();
  await expect(status).toHaveAttribute("data-state", "degraded", {
    timeout: FINAL_STATE_TIMEOUT_MS,
  });
  await expect(status).toHaveAttribute("aria-busy", "false");
  await expect(status).toContainText("The service is working with problems.");
  await expect(status).not.toContainText("unavailable");
});

for (const [label, env, state] of [
  ["working", PANEL_UP_ENV, "working"],
  ["degraded", PANEL_DEGRADED_ENV, "degraded"],
  ["unavailable", PANEL_DOWN_ENV, "unavailable"],
] as const) {
  test(`AC-3: the panel shows the service version when the service is ${label}`, async ({
    page,
  }) => {
    await page.goto(panelUrl(env));
    const status = page.locator("#service-status");
    await expect(status).toHaveAttribute("data-state", state, { timeout: FINAL_STATE_TIMEOUT_MS });
    await expectVersionBelow(page);
  });
}

test("AC-3: the panel shows the service version while the status is loading", async ({ page }) => {
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/status", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(panelUrl(PANEL_UP_ENV));
  await expect(page.locator("#service-status")).toHaveAttribute("data-state", "loading");
  await expectVersionBelow(page);
  release();
});

async function expectVersionBelow(page: Page): Promise<void> {
  const version = page.locator("#service-version");
  await expect(version).toBeVisible();
  await expect(version).toHaveText(`Service version: ${SERVICE_VERSION}`);
  await expect(page.locator("#service-status")).not.toContainText(SERVICE_VERSION);
  const statusBox = await page.locator("#service-status").boundingBox();
  const versionBox = await version.boundingBox();
  if (statusBox === null || versionBox === null) throw new Error("no bounding box");
  expect(versionBox.y).toBeGreaterThanOrEqual(statusBox.y + statusBox.height);
}

for (const [label, env, state] of [
  ["working", PANEL_UP_ENV, "working"],
  ["degraded", PANEL_DEGRADED_ENV, "degraded"],
  ["unavailable", PANEL_DOWN_ENV, "unavailable"],
] as const) {
  test(`AC-5: the panel shows how long ago the status was checked when it is ${label}`, async ({
    page,
  }) => {
    await page.goto(panelUrl(env));
    await expect(page.locator("#service-status")).toHaveAttribute("data-state", state, {
      timeout: FINAL_STATE_TIMEOUT_MS,
    });
    const age = page.locator("#status-age");
    await expect(age).toBeVisible();
    await expect(age).toHaveText(/^Consultado hace \d+ s$/);
    await expect(page.locator("#service-status")).not.toContainText("Consultado");
    const first = await age.textContent();
    await expect(age).not.toHaveText(first ?? "", { timeout: 5000 });
    const versionBox = await page.locator("#service-version").boundingBox();
    const ageBox = await age.boundingBox();
    if (versionBox === null || ageBox === null) throw new Error("no bounding box");
    expect(ageBox.y).toBeGreaterThanOrEqual(versionBox.y + versionBox.height);
  });
}

test("AC-5: #status-age is not visible while the status is loading", async ({ page }) => {
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/status", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(panelUrl(PANEL_UP_ENV));
  await expect(page.locator("#service-status")).toHaveAttribute("data-state", "loading");
  await expect(page.locator("#status-age")).toBeHidden();
  release();
  await expect(page.locator("#status-age")).toBeVisible();
});

for (const [label, env] of [
  ["up", PANEL_UP_ENV],
  ["down", PANEL_DOWN_ENV],
] as const) {
  test(`AC-6: the panel queries /api/status only once while the service is ${label}`, async ({
    page,
  }) => {
    let requests = 0;
    await page.route("**/api/status", async (route) => {
      requests += 1;
      await route.continue();
    });
    await page.goto(panelUrl(env));
    await expect(page.locator("#status-age")).toBeVisible({ timeout: FINAL_STATE_TIMEOUT_MS });
    await page.waitForTimeout(3500);
    expect(requests).toBe(1);
  });
}
