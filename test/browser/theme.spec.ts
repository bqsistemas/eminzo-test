import { expect, type Page, test } from "@playwright/test";
import { PANEL_DEGRADED_ENV, PANEL_DOWN_ENV, PANEL_UP_ENV } from "./ports.ts";

const FINAL_STATE_TIMEOUT_MS = 15_000;
const DARK = { background: "rgb(15, 23, 42)", foreground: "rgb(248, 250, 252)" };
const LIGHT = { background: "rgb(248, 250, 252)", foreground: "rgb(15, 23, 42)" };
const LIGHT_RING = "rgb(15, 23, 42)";

const ENGLISH = { toLight: "Switch to light theme", toDark: "Switch to dark theme" };
const SPANISH = { toLight: "Cambiar a tema claro", toDark: "Cambiar a tema oscuro" };
const PAGES = [
  { path: "index.html", text: ENGLISH },
  { path: "related-repositories.html", text: SPANISH },
  { path: "demo-day.html", text: SPANISH },
] as const;

function pageUrl(path: string, name: string = PANEL_UP_ENV): string {
  const url = process.env[name];
  if (!url) throw new Error(`${name} is not set: run the tests with \`npm run test:browser\``);
  return new URL(path, url).href;
}

async function expectTheme(page: Page, theme: typeof DARK): Promise<void> {
  await expect(page.locator("html")).toHaveCSS("background-color", theme.background);
  await expect(page.locator("body")).toHaveCSS("color", theme.foreground);
}

/** Every page opened after this call finds light already chosen, whatever its origin. */
async function chooseLight(page: Page): Promise<void> {
  await page.addInitScript(() => window.localStorage.setItem("landing-theme", "light"));
}

/** Visible elements with their own text whose contrast is under 4.5:1. */
async function lowContrast(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const parse = (c: string): number[] => (c.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([r = 0, g = 0, b = 0]: number[]): number => {
      const f = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const bgOf = (el: Element | null): number[] => {
      for (let e = el; e; e = e.parentElement) {
        const c = parse(getComputedStyle(e).backgroundColor);
        if (c.length >= 3 && (c[3] ?? 1) > 0) return c;
      }
      return [255, 255, 255];
    };
    const bad: string[] = [];
    for (const el of document.body.querySelectorAll("*")) {
      const own = [...el.childNodes].some(
        (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "",
      );
      if (!own || el.getClientRects().length === 0) continue;
      const a = lum(parse(getComputedStyle(el).color));
      const b = lum(bgOf(el));
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 4.5) bad.push(`${el.tagName}.${el.className}: ${ratio.toFixed(2)}`);
    }
    return bad;
  });
}

test("AC1: without a choice the three pages open in dark on a light system and store nothing", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  for (const { path } of PAGES) {
    await page.goto(pageUrl(path));
    await expect(page.locator("#theme-toggle")).toBeVisible();
    await expectTheme(page, DARK);
    expect(await page.evaluate(() => window.localStorage.length)).toBe(0);
  }
});

for (const { path, text } of PAGES) {
  test(`AC2: the button of ${path} is reached with Tab and switches with Enter and Space`, async ({
    page,
  }) => {
    await page.goto(pageUrl(path));
    const toggle = page.locator("#theme-toggle");
    await expect(toggle).toHaveText(text.toLight);
    const isFocused = () => toggle.evaluate((el) => el === document.activeElement);
    for (let i = 0; i < 20 && !(await isFocused()); i++) await page.keyboard.press("Tab");
    await expect(toggle).toBeFocused();

    await page.keyboard.press("Enter");
    await expectTheme(page, LIGHT);
    await expect(toggle).toHaveText(text.toDark);

    await page.keyboard.press("Space");
    await expectTheme(page, DARK);
    await expect(toggle).toHaveText(text.toLight);
  });
}

test("AC3: the choice survives reloads and navigation between the three pages", async ({
  page,
}) => {
  await page.goto(pageUrl("index.html"));
  for (const theme of [LIGHT, DARK]) {
    await page.locator("#theme-toggle").click();
    await expectTheme(page, theme);
    await page.reload();
    await expectTheme(page, theme);
    for (const path of ["related-repositories.html", "demo-day.html"]) {
      await page.locator(`nav.sidebar a[href$="${path}"]`).click();
      await expect(page).toHaveURL(new RegExp(`/${path}$`));
      await expectTheme(page, theme);
      await page.getByRole("link", { name: "Volver al panel" }).click();
      await expect(page.locator("#service-status")).toBeVisible();
      await expectTheme(page, theme);
    }
  }
});

test("AC3: the stored theme does not wait for the theme module", async ({ page }) => {
  await chooseLight(page);
  await page.route(/\/theme\.ts(\?|$)/, (route) => route.abort());
  for (const { path } of PAGES) {
    await page.goto(pageUrl(path));
    await expectTheme(page, LIGHT);
    await expect(page.locator("#theme-toggle")).toBeHidden();
  }
});

test("AC4: light keeps 4.5:1 contrast in every service state, block and hover of the panel", async ({
  page,
}) => {
  await chooseLight(page);
  const status = page.locator("#service-status");

  // loading: hold the status response until the check is done.
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/status", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(pageUrl("index.html"));
  await expect(page.locator("#theme-toggle")).toBeVisible();
  await expect(status).toHaveAttribute("data-state", "loading");
  await expectTheme(page, LIGHT);
  expect(await lowContrast(page)).toEqual([]);
  release();

  for (const [name, state] of [
    [PANEL_UP_ENV, "working"],
    [PANEL_DEGRADED_ENV, "degraded"],
    [PANEL_DOWN_ENV, "unavailable"],
  ] as const) {
    await page.goto(pageUrl("index.html", name));
    await expect(status).toHaveAttribute("data-state", state, { timeout: FINAL_STATE_TIMEOUT_MS });
    await expectTheme(page, LIGHT);
    expect(await lowContrast(page), state).toEqual([]);
  }

  for (const id of ["events", "samuel", "new"]) {
    await page.goto(pageUrl(`index.html#${id}`));
    await expect(page.locator(`#${id}`)).toBeVisible();
    expect(await lowContrast(page), id).toEqual([]);
  }
  await page.locator(".sidebar-links a").first().hover();
  expect(await lowContrast(page)).toEqual([]);
  await page.locator("#theme-toggle").hover();
  expect(await lowContrast(page)).toEqual([]);
});

test("AC4: light keeps 4.5:1 contrast in the two Spanish pages and every metaphor language", async ({
  page,
}) => {
  await chooseLight(page);
  await page.goto(pageUrl("related-repositories.html"));
  await expect(page.locator("#theme-toggle")).toBeVisible();
  await expectTheme(page, LIGHT);
  expect(await lowContrast(page)).toEqual([]);

  await page.goto(pageUrl("demo-day.html"));
  await expect(page.locator("#theme-toggle")).toBeVisible();
  await expectTheme(page, LIGHT);
  for (const lang of ["es", "en", "pt"]) {
    await page.locator(`#metaphor-lang-${lang}`).check();
    expect(await lowContrast(page), lang).toEqual([]);
  }
});

for (const { path } of PAGES) {
  test(`AC4: in light every control of ${path} shows the ring outline on Tab focus`, async ({
    page,
  }) => {
    await chooseLight(page);
    await page.goto(pageUrl(path));
    await expect(page.locator("#theme-toggle")).toBeVisible();
    // A radio group is a single Tab stop: its checked radio.
    const total = await page.locator("a[href], button, input:checked").count();
    const seen = new Set<string>();
    for (let i = 0; i < total + 5 && seen.size < total; i++) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el?.matches("a, button, input")) return null;
        const s = getComputedStyle(el);
        return {
          key: el.id || (el.getAttribute("href") ?? ""),
          style: s.outlineStyle,
          width: Number.parseFloat(s.outlineWidth),
          color: s.outlineColor,
        };
      });
      if (!info) continue;
      expect(info.style, info.key).toBe("solid");
      expect(info.width, info.key).toBeGreaterThanOrEqual(2);
      expect(info.color, info.key).toBe(LIGHT_RING);
      seen.add(info.key);
    }
    expect(seen.size).toBe(total);
  });
}

const BROKEN_STORAGE: [string, () => void][] = [
  [
    "storage that throws on access",
    () => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new Error("storage is unavailable");
        },
      });
    },
  ],
  [
    "storage that rejects writes",
    () => {
      Storage.prototype.setItem = () => {
        throw new Error("storage is full");
      };
    },
  ],
  ["an invalid stored value", () => window.localStorage.setItem("landing-theme", "purple")],
];

for (const [name, breakStorage] of BROKEN_STORAGE) {
  test(`AC5: with ${name} the pages open in dark without errors and the button works`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(breakStorage);
    for (const { path, text } of PAGES) {
      await page.goto(pageUrl(path));
      const toggle = page.locator("#theme-toggle");
      await expect(toggle).toHaveText(text.toLight);
      await expectTheme(page, DARK);
      await toggle.click();
      await expectTheme(page, LIGHT);
      await expect(toggle).toHaveText(text.toDark);
      await toggle.click();
      await expectTheme(page, DARK);
    }
    expect(errors).toEqual([]);
  });
}

test("AC6: without JavaScript the three pages are dark and the button does not show", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false, colorScheme: "light" });
  try {
    const page = await context.newPage();
    for (const { path } of PAGES) {
      await page.goto(pageUrl(path));
      await expectTheme(page, DARK);
      await expect(page.locator("#theme-toggle")).toHaveCount(1);
      await expect(page.locator("#theme-toggle")).toBeHidden();
    }
  } finally {
    await context.close();
  }
});

test("AC2: the visible button causes no horizontal overflow at 375 px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const { path } of PAGES) {
    await page.goto(pageUrl(path));
    await expect(page.locator("#theme-toggle")).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
