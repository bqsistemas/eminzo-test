import { expect, type Page, test } from "@playwright/test";
import { lowContrast } from "./contrast.ts";
import { PANEL_DEGRADED_ENV, PANEL_DOWN_ENV, PANEL_UP_ENV } from "./ports.ts";

const FINAL_STATE_TIMEOUT_MS = 15_000;
const KEY = "panel-theme";

const COLORS = {
  dark: { background: "rgb(15, 23, 42)", text: "rgb(248, 250, 252)", ring: "rgb(255, 255, 255)" },
  light: { background: "rgb(255, 255, 255)", text: "rgb(15, 23, 42)", ring: "rgb(15, 23, 42)" },
} as const;
type Theme = keyof typeof COLORS;
const THEMES = ["dark", "light"] as const;

const ES = { toLight: "Cambiar a tema claro", toDark: "Cambiar a tema oscuro" };
const PAGES = [
  { path: "index.html", toLight: "Switch to light theme", toDark: "Switch to dark theme" },
  { path: "related-repositories.html", ...ES },
  { path: "demo-day.html", ...ES },
] as const;

function pageUrl(path: string, panel: string = PANEL_UP_ENV): string {
  const base = process.env[panel];
  if (!base) throw new Error(`${panel} is not set: run the tests with \`npm run test:browser\``);
  return new URL(path, base).href;
}

const toggle = (page: Page) => page.locator("#theme-toggle");
const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), KEY);

/** Every page opened after this call starts with the value already saved. */
async function saveBeforeOpening(page: Page, value: string): Promise<void> {
  const entry = [KEY, value] as const;
  await page.addInitScript(([key, saved]) => localStorage.setItem(key, saved), entry);
}

async function expectTheme(page: Page, theme: Theme): Promise<void> {
  const root = page.locator("html");
  await expect(root).toHaveCSS("background-color", COLORS[theme].background);
  await expect(root).toHaveCSS("color-scheme", theme);
  await expect(page.locator("body")).toHaveCSS("color", COLORS[theme].text);
}

async function expectState(page: Page, state: string): Promise<void> {
  await expect(page.locator("#service-status")).toHaveAttribute("data-state", state, {
    timeout: FINAL_STATE_TIMEOUT_MS,
  });
}

for (const { path, toLight, toDark } of PAGES) {
  test(`AC1: the ${path} button switches the theme with the keyboard and the mouse`, async ({
    page,
  }) => {
    await page.goto(pageUrl(path));
    const lightButton = page.getByRole("button", { name: toLight, exact: true });
    const darkButton = page.getByRole("button", { name: toDark, exact: true });
    await expect(lightButton).toBeVisible();
    await expect(page.getByRole("button")).toHaveCount(1);

    const focused = () => toggle(page).evaluate((el) => el === document.activeElement);
    for (let i = 0; i < 20 && !(await focused()); i++) await page.keyboard.press("Tab");
    await expect(lightButton).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(darkButton).toBeFocused();
    await expectTheme(page, "light");

    await page.keyboard.press("Space");
    await expect(lightButton).toBeFocused();
    await expectTheme(page, "dark");

    await lightButton.click();
    await expect(darkButton).toBeVisible();
    await expectTheme(page, "light");
  });

  test(`AC1: without JavaScript ${path} is dark and shows no button`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto(pageUrl(path));
      await expect(page.locator("h1")).toBeVisible();
      await expect(toggle(page)).toBeHidden();
      await expect(page.locator("html")).toHaveCSS("background-color", COLORS.dark.background);
    } finally {
      await context.close();
    }
  });

  test(`AC2: ${path} opens dark with a light system theme and saves nothing`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(pageUrl(path));
    await expect(toggle(page)).toBeVisible();
    await expectTheme(page, "dark");
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
  });

  test(`AC4: ${path} is light from the first frame, without waiting for the module`, async ({
    page,
  }) => {
    await saveBeforeOpening(page, "light");
    // Records the page background on every frame since the load starts.
    await page.addInitScript(() => {
      const frames: string[] = [];
      Object.assign(window, { frames_seen: frames });
      const sample = () => {
        if (document.body) {
          frames.push(getComputedStyle(document.documentElement).backgroundColor);
        }
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(/\/theme\.ts/, async (route) => {
      await held;
      await route.continue();
    });

    await page.goto(pageUrl(path), { waitUntil: "commit" });
    await expect(page.locator("h1")).toBeVisible();
    await expect(toggle(page)).toBeHidden();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expectTheme(page, "light");

    release();
    await expect(toggle(page)).toBeVisible();
    const frames = await page.evaluate(
      () => (window as unknown as { frames_seen: string[] }).frames_seen,
    );
    expect(frames).toContain(COLORS.light.background);
    expect(frames).not.toContain(COLORS.dark.background);
  });
}

test("AC3: the theme stays after a reload and across the three pages, both ways", async ({
  page,
  context,
}) => {
  await page.goto(pageUrl("index.html"));
  await expect(toggle(page)).toBeVisible();
  expect(await stored(page)).toBeNull();
  await toggle(page).click();
  await expectTheme(page, "light");
  expect(await stored(page)).toBe("light");

  await page.reload();
  await expectTheme(page, "light");
  await page.locator('nav.sidebar a[href$="related-repositories.html"]').click();
  await expect(page).toHaveURL(/related-repositories\.html$/);
  await expectTheme(page, "light");
  await page.getByRole("link", { name: "Volver al panel" }).click();
  await expect(page).toHaveURL(/index\.html$/);
  await expectTheme(page, "light");
  await page.locator('nav.sidebar a[href$="demo-day.html"]').click();
  await expect(page).toHaveURL(/demo-day\.html$/);
  await expectTheme(page, "light");

  await page.getByRole("button", { name: ES.toDark, exact: true }).click();
  await expectTheme(page, "dark");
  expect(await stored(page)).toBe("dark");
  await page.goBack();
  await expect(page).toHaveURL(/index\.html$/);
  await expectTheme(page, "dark");
  await expect(toggle(page)).toHaveText("Switch to light theme");
  expect(await context.cookies()).toHaveLength(0);
});

test("AC5: the light theme keeps 4.5:1 in every service state, block and hover", async ({
  page,
}) => {
  await saveBeforeOpening(page, "light");
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/status", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(pageUrl("index.html"));
  await expect(toggle(page)).toBeVisible();
  await expectState(page, "loading");
  await expectTheme(page, "light");
  expect(await lowContrast(page)).toEqual([]);
  release();
  await expectState(page, "working");
  await expect(page.locator("#service-status")).toHaveCSS("color", "rgb(22, 101, 52)");
  expect(await lowContrast(page)).toEqual([]);

  for (const id of ["events", "samuel", "new"]) {
    await page.locator(`.sidebar-links a[href="#${id}"]`).click();
    await expect(page.locator(`#${id}`)).toBeVisible();
    // The mouse stays over the link, so this also measures the hover colours.
    expect(await lowContrast(page), id).toEqual([]);
  }
  await toggle(page).hover();
  expect(await lowContrast(page)).toEqual([]);

  await page.goto(pageUrl("index.html", PANEL_DEGRADED_ENV));
  await expectState(page, "degraded");
  await expectTheme(page, "light");
  expect(await lowContrast(page)).toEqual([]);

  await page.goto(pageUrl("index.html", PANEL_DOWN_ENV));
  await expectState(page, "unavailable");
  await expectTheme(page, "light");
  await expect(page.locator("#service-status")).toHaveCSS("color", "rgb(185, 28, 28)");
  expect(await lowContrast(page)).toEqual([]);
});

for (const theme of THEMES) {
  test(`AC5: the button and the Spanish pages keep 4.5:1 in the ${theme} theme`, async ({
    page,
  }) => {
    await saveBeforeOpening(page, theme);
    for (const { path } of PAGES) {
      await page.goto(pageUrl(path));
      await toggle(page).hover();
      await expectTheme(page, theme);
      expect(await lowContrast(page), path).toEqual([]);
    }
    for (const lang of ["es", "en", "pt"]) {
      await page.locator(`#metaphor-lang-${lang}`).check();
      expect(await lowContrast(page), lang).toEqual([]);
    }
  });

  test(`AC5: every control shows a ring outline on Tab focus in the ${theme} theme`, async ({
    page,
  }) => {
    await saveBeforeOpening(page, theme);
    for (const { path } of PAGES) {
      await page.goto(pageUrl(path));
      await expect(toggle(page)).toBeVisible();
      // Tab stops once in a radio group, on the checked radio.
      const total = await page.locator("a[href], button, input:checked").count();
      const seen = new Set<string>();
      for (let i = 0; i < total + 5 && seen.size < total; i++) {
        await page.keyboard.press("Tab");
        const info = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return null;
          const s = getComputedStyle(el);
          return {
            control: el.id || (el.getAttribute("href") ?? el.tagName),
            style: s.outlineStyle,
            width: Number.parseFloat(s.outlineWidth),
            color: s.outlineColor,
          };
        });
        if (!info) continue;
        expect(info.style, info.control).not.toBe("none");
        expect(info.width, info.control).toBeGreaterThanOrEqual(2);
        expect(info.color, info.control).toBe(COLORS[theme].ring);
        seen.add(info.control);
      }
      expect(seen.size, path).toBe(total);
    }
  });

  test(`AC1: no horizontal overflow at 375 px with the button in the ${theme} theme`, async ({
    page,
  }) => {
    await saveBeforeOpening(page, theme);
    await page.setViewportSize({ width: 375, height: 800 });
    for (const { path } of PAGES) {
      await page.goto(pageUrl(path));
      await expect(toggle(page)).toBeVisible();
      const fits = await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      );
      expect(fits, path).toBe(true);
    }
  });
}

const BROKEN_STORAGE: { name: string; prepare: (page: Page) => Promise<unknown> }[] = [
  {
    name: "is not accessible",
    prepare: (page) =>
      page.addInitScript(() => {
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new DOMException("Access is denied", "SecurityError");
          },
        });
      }),
  },
  {
    name: "rejects writes",
    prepare: (page) =>
      page.addInitScript(() => {
        Storage.prototype.setItem = () => {
          throw new DOMException("Quota exceeded", "QuotaExceededError");
        };
      }),
  },
  { name: "has an invalid value", prepare: (page) => saveBeforeOpening(page, "blue") },
];

for (const { name, prepare } of BROKEN_STORAGE) {
  test(`AC6: when localStorage ${name} the pages open dark and the button works`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      // A missing resource, such as a favicon, is not an error of the theme.
      if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
        errors.push(message.text());
      }
    });
    await prepare(page);
    for (const { path, toLight, toDark } of PAGES) {
      await page.goto(pageUrl(path));
      await expectTheme(page, "dark");
      await page.getByRole("button", { name: toLight, exact: true }).click();
      await expectTheme(page, "light");
      await page.getByRole("button", { name: toDark, exact: true }).click();
      await expectTheme(page, "dark");
    }
    expect(errors).toEqual([]);
  });
}
