import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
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

const demoDayUrl = (): string => new URL("demo-day.html", panelUrl()).href;
const langs = ["es", "en", "pt", "fr"] as const;
const metaphorIds = (lang: string): string[] =>
  ["eminzo-metaphor", "eminzo-pipeline-metaphor", "eminzo-agents-metaphor"].map((id) =>
    lang === "es" ? `#${id}` : `#${id}-${lang}`,
  );

async function expectOnly(page: Page, lang: string): Promise<void> {
  for (const l of langs)
    for (const sel of metaphorIds(l))
      if (l === lang) await expect(page.locator(sel)).toBeVisible();
      else await expect(page.locator(sel)).toBeHidden();
}

test("AC-3: Demo Day shows one language at a time, switched with the keyboard", async ({
  page,
}) => {
  await page.clock.install({ time: new Date(2026, 11, 10, 12, 0, 0) });
  await page.goto(demoDayUrl());
  await expect(page.locator("#metaphor-lang-es")).toBeChecked();
  await expectOnly(page, "es");
  const date = await page.locator("#demo-day-date").textContent();
  await page.locator("#metaphor-lang-es").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#metaphor-lang-en")).toBeChecked();
  await expectOnly(page, "en");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#metaphor-lang-pt")).toBeChecked();
  await expectOnly(page, "pt");
  // AC-2: French by keyboard.
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#metaphor-lang-fr")).toBeChecked();
  await expectOnly(page, "fr");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#metaphor-lang-es")).toBeChecked();
  await expectOnly(page, "es");
  await expect(page.locator("#demo-day-date")).toHaveText(date ?? "");
  await expect(page.getByRole("link", { name: "Volver al panel" })).toBeVisible();
});

test("AC-4: reloading returns to Spanish and stores nothing", async ({ page, context }) => {
  await page.goto(demoDayUrl());
  await page.locator("#metaphor-lang-pt").check();
  await expectOnly(page, "pt");
  // AC-3: French is not remembered after reload.
  await page.locator("#metaphor-lang-fr").check();
  await expectOnly(page, "fr");
  await page.reload();
  await expect(page.locator("#metaphor-lang-es")).toBeChecked();
  await expectOnly(page, "es");
  expect(page.url()).toBe(demoDayUrl());
  expect(await page.evaluate(() => window.localStorage.length)).toBe(0);
  expect(await context.cookies()).toHaveLength(0);
});

test("AC-5: the selector works with JavaScript disabled", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(demoDayUrl());
    await expectOnly(page, "es");
    await page.locator("#metaphor-lang-pt").check();
    await expectOnly(page, "pt");
    // AC-2: French by click without JavaScript.
    await page.locator("#metaphor-lang-fr").check();
    await expectOnly(page, "fr");
  } finally {
    await context.close();
  }
});

test("AC-6: radios show a 2px ring outline and 375px has no horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(demoDayUrl());
  await page.locator("#metaphor-lang-es").focus();
  await page.keyboard.press("ArrowRight");
  const outline = await page.locator("#metaphor-lang-en").evaluate((el) => {
    const s = getComputedStyle(el);
    const probe = document.createElement("span");
    probe.style.color = "var(--color-ring)";
    document.body.append(probe);
    const ring = getComputedStyle(probe).color;
    probe.remove();
    return {
      width: Number.parseFloat(s.outlineWidth),
      style: s.outlineStyle,
      color: s.outlineColor,
      ring,
    };
  });
  // AC-4: four options at 375px keep the ring (the fr radio too) and do not overflow.
  await page.locator("#metaphor-lang-fr").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  expect(
    await page.locator("#metaphor-lang-fr").evaluate((el) => getComputedStyle(el).outlineStyle),
  ).not.toBe("none");
  const frOutline = await page.locator("#metaphor-lang-fr").evaluate((el) => {
    const s = getComputedStyle(el);
    return { width: Number.parseFloat(s.outlineWidth), color: s.outlineColor };
  });
  expect(frOutline.width).toBeGreaterThanOrEqual(2);
  expect(frOutline.color).toBe(outline.ring);
  expect(outline.width).toBeGreaterThanOrEqual(2);
  expect(outline.style).not.toBe("none");
  expect(outline.color).toBe(outline.ring);
  for (const l of langs) {
    await page.locator(`#metaphor-lang-${l}`).check();
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
    expect(fits, l).toBe(true);
    // AC-4: each radio shares a line with its label.
    for (const id of langs) {
      const radio = await page.locator(`#metaphor-lang-${id}`).boundingBox();
      const label = await page.locator(`label[for="metaphor-lang-${id}"]`).boundingBox();
      expect(
        radio && label && radio.y < label.y + label.height && label.y < radio.y + radio.height,
        id,
      ).toBe(true);
    }
  }
  const css = readFileSync(join(process.cwd(), "src/web/styles.css"), "utf8");
  expect(css).not.toMatch(/\btransition\b|\banimation\b|@keyframes/);
});
