import { expect, type Page, test } from "@playwright/test";
import { PANEL_UP_ENV } from "./ports.ts";

const DARK_BACKGROUND = "rgb(15, 23, 42)";
const DARK_FOREGROUND = "rgb(248, 250, 252)";
const LIGHT_BACKGROUND = "rgb(248, 250, 252)";
const LIGHT_FOREGROUND = "rgb(15, 23, 42)";
const DARK_RING = "rgb(255, 255, 255)";
const LIGHT_RING = "rgb(15, 23, 42)";

const PAGES = [
  { path: "index.html", toLight: "Switch to light theme", toDark: "Switch to dark theme" },
  {
    path: "related-repositories.html",
    toLight: "Cambiar a tema claro",
    toDark: "Cambiar a tema oscuro",
  },
  { path: "demo-day.html", toLight: "Cambiar a tema claro", toDark: "Cambiar a tema oscuro" },
] as const;

function pageUrl(path: string): string {
  const url = process.env[PANEL_UP_ENV];
  if (!url)
    throw new Error(`${PANEL_UP_ENV} is not set: run the tests with \`npm run test:browser\``);
  return new URL(path, url).href;
}

async function expectTheme(page: Page, theme: "light" | "dark"): Promise<void> {
  const light = theme === "light";
  await expect(page.locator("html")).toHaveCSS(
    "background-color",
    light ? LIGHT_BACKGROUND : DARK_BACKGROUND,
  );
  await expect(page.locator("body")).toHaveCSS("color", light ? LIGHT_FOREGROUND : DARK_FOREGROUND);
}

async function expectButton(page: Page, theme: "light" | "dark"): Promise<void> {
  const light = theme === "light";
  await expect(page.locator("#theme-toggle")).toBeVisible();
  await expect(page.locator(".theme-icon-sun")).toBeVisible({ visible: !light });
  await expect(page.locator(".theme-icon-moon")).toBeVisible({ visible: light });
}

const storedKeys = (page: Page) => page.evaluate(() => Object.entries(window.localStorage));

for (const { path, toLight, toDark } of PAGES) {
  test(`AC1: ${path} shows the button at the top right without horizontal overflow`, async ({
    page,
  }) => {
    for (const width of [375, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(pageUrl(path));
      await expect(page.locator("#theme-toggle")).toBeVisible();
      const box = await page.locator("#theme-toggle").boundingBox();
      const client = await page.evaluate(() => document.documentElement.clientWidth);
      const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
      if (!box) throw new Error("the button has no box");
      expect(scroll, `${width}`).toBeLessThanOrEqual(client);
      expect(box.x + box.width, `${width}`).toBeLessThanOrEqual(client);
      expect(box.x + box.width, `${width}`).toBeGreaterThanOrEqual(client - 24);
      expect(box.y, `${width}`).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, `${width}`).toBeLessThanOrEqual(64);
    }
  });

  test(`AC2, AC3: ${path} opens dark, switches both ways and stores only on click`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(pageUrl(path));
    await expectButton(page, "dark");
    await expectTheme(page, "dark");
    expect(await storedKeys(page)).toEqual([]);

    await page.locator("#theme-toggle").click();
    await expectButton(page, "light");
    await expectTheme(page, "light");
    expect(await storedKeys(page)).toEqual([["theme", "light"]]);

    await page.locator("#theme-toggle").click();
    await expectButton(page, "dark");
    await expectTheme(page, "dark");
    expect(await storedKeys(page)).toEqual([["theme", "dark"]]);
  });

  test(`AC4: ${path} switches the theme when the storage is blocked`, async ({ page }) => {
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("blocked", "SecurityError");
        },
      });
    });
    await page.goto(pageUrl(path));
    await expectButton(page, "dark");
    await page.locator("#theme-toggle").click();
    await expectTheme(page, "light");
    await page.locator("#theme-toggle").click();
    await expectTheme(page, "dark");
    expect(errors).toEqual([]);
  });

  test(`AC5: ${path} is light from the head script alone, before the body exists`, async ({
    page,
  }) => {
    await page.route("**/*.ts", (route) => route.abort());
    await page.addInitScript(() => {
      window.localStorage.setItem("theme", "light");
      // Records whether the body existed when the theme was applied.
      const original = Element.prototype.setAttribute;
      Element.prototype.setAttribute = function (name, value) {
        if (name === "data-theme")
          original.call(this, "data-body-at-theme", String(document.body !== null));
        original.call(this, name, value);
      };
    });
    await page.goto(pageUrl(path));
    await expectTheme(page, "light");
    await expect(page.locator("html")).toHaveAttribute("data-body-at-theme", "false");
    await expect(page.locator("#theme-toggle")).toBeHidden();
  });

  test(`AC7: ${path} has a button with a name, a focus ring and keyboard use`, async ({ page }) => {
    await page.goto(pageUrl(path));
    const dark = page.getByRole("button", { name: toLight, exact: true });
    const light = page.getByRole("button", { name: toDark, exact: true });
    await expect(dark).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(dark).toBeFocused();
    await expect(dark).toHaveCSS("outline-style", "solid");
    await expect(dark).toHaveCSS("outline-width", "2px");
    await expect(dark).toHaveCSS("outline-color", DARK_RING);

    await page.keyboard.press("Enter");
    await expectTheme(page, "light");
    await expect(light).toBeFocused();
    await expect(light).toHaveCSS("outline-style", "solid");
    await expect(light).toHaveCSS("outline-color", LIGHT_RING);

    await page.keyboard.press("Space");
    await expectTheme(page, "dark");
    await expect(dark).toBeFocused();
  });

  test(`AC8: ${path} is dark and has no button without JavaScript`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, colorScheme: "light" });
    try {
      const page = await context.newPage();
      await page.goto(pageUrl(path));
      await expect(page.locator("h1")).toBeVisible();
      await expectTheme(page, "dark");
      await expect(page.locator("#theme-toggle")).toBeHidden();
    } finally {
      await context.close();
    }
  });
}

test("AC1: the panel header is above the content when wide and above everything when narrow", async ({
  page,
}) => {
  const boxOf = async (selector: string) => {
    const box = await page.locator(selector).boundingBox();
    if (!box) throw new Error(`${selector} has no box`);
    return box;
  };
  await page.goto(pageUrl("index.html"));

  await page.setViewportSize({ width: 1200, height: 800 });
  let header = await boxOf(".site-header");
  let sidebar = await boxOf(".sidebar");
  let panel = await boxOf("main.panel");
  expect([sidebar.x, sidebar.y, sidebar.height]).toEqual([0, 0, 800]);
  expect(header.y).toBe(0);
  expect(header.x).toBeGreaterThanOrEqual(sidebar.x + sidebar.width);
  expect(panel.y).toBeGreaterThanOrEqual(header.y + header.height);

  await page.setViewportSize({ width: 375, height: 800 });
  header = await boxOf(".site-header");
  sidebar = await boxOf(".sidebar");
  panel = await boxOf("main.panel");
  expect([header.x, header.y, header.width]).toEqual([0, 0, 375]);
  expect(sidebar.y).toBeGreaterThanOrEqual(header.y + header.height);
  expect(panel.y).toBeGreaterThanOrEqual(sidebar.y + sidebar.height);
});

test("AC4: the theme stays on reload, across the pages, on going back and in another tab", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto(pageUrl("index.html"));
  await page.locator("#theme-toggle").click();
  await expectTheme(page, "light");
  await page.reload();
  await expectTheme(page, "light");
  await expectButton(page, "light");

  for (const path of ["related-repositories.html", "demo-day.html"]) {
    await page.locator(`nav.sidebar a[href$="${path}"]`).click();
    await expect(page).toHaveURL(pageUrl(path));
    await expectTheme(page, "light");
    await page.getByRole("link", { name: "Volver al panel" }).click();
    await expect(page).toHaveURL(pageUrl("index.html"));
    await expectTheme(page, "light");
  }

  const other = await context.newPage();
  await other.goto(pageUrl("demo-day.html"));
  await expectTheme(other, "light");
  await expectButton(other, "light");

  // A change made in the next page is still there after going back.
  await page.locator('nav.sidebar a[href$="demo-day.html"]').click();
  await expect(page).toHaveURL(pageUrl("demo-day.html"));
  await page.locator("#theme-toggle").click();
  await expectTheme(page, "dark");
  await page.goBack();
  await expect(page).toHaveURL(pageUrl("index.html"));
  await expectTheme(page, "dark");
  await expectButton(page, "dark");
});
