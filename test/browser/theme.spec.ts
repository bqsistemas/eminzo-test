import { expect, test } from "@playwright/test";
import { PANEL_UP_ENV } from "./ports.ts";

function url(path: string) {
  return new URL(path, process.env[PANEL_UP_ENV]).href;
}

const paths = ["/", "/related-repositories.html", "/demo-day.html"];
const dark = "rgb(15, 23, 42)";
const light = "rgb(248, 250, 252)";

for (const path of paths) {
  test(`AC1, AC2, AC3, AC7, AC10: theme control on ${path}`, async ({ page }) => {
    const external: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).origin !== new URL(url(path)).origin) external.push(request.url());
    });
    const button = page.locator("header button");
    const english = path === "/";
    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme: width === 320 ? "light" : "dark" });
      await page.goto(url(path));
      await expect(page.locator("html")).toHaveCSS("background-color", dark);
      await expect(button).toBeVisible();
      const rect = await button.boundingBox();
      expect(rect?.y).toBeLessThan(48);
      expect(rect?.x).toBeGreaterThan(width - 100);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      await expect(button.locator('svg[aria-hidden="true"]')).toHaveCount(2);
      await expect(button.locator(".sun")).toBeVisible();
      await expect(button.locator(".moon")).toBeHidden();
      await expect(button).toHaveAccessibleName(
        english ? "Switch to light theme" : "Cambiar a tema claro",
      );
      await page.keyboard.press("Tab");
      await expect(button).toBeFocused();
      await expect(button).toHaveCSS("outline-style", "solid");
      await page.keyboard.press("Enter");
      await expect(page.locator("html")).toHaveCSS("background-color", light);
      await expect(button.locator(".moon")).toBeVisible();
      await expect(button.locator(".sun")).toBeHidden();
      await expect(button).toHaveAccessibleName(
        english ? "Switch to dark theme" : "Cambiar a tema oscuro",
      );
      await page.keyboard.press("Space");
      await expect(page.locator("html")).toHaveCSS("background-color", dark);
      await page.evaluate(() => localStorage.clear());
    }
    expect(external).toEqual([]);
  });

  test(`AC5: light before the interaction module loads on ${path}`, async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("eminzo-theme", "light");
      function capture() {
        if (!document.querySelector("h1")) {
          requestAnimationFrame(capture);
          return;
        }
        const root = document.documentElement;
        root.dataset.firstBackground = getComputedStyle(root).backgroundColor;
        root.dataset.firstText = getComputedStyle(document.body).color;
      }
      requestAnimationFrame(capture);
    });
    const gate = Promise.withResolvers<void>();
    await page.route("**/theme.ts*", async (route) => {
      await gate.promise;
      await route.continue();
    });
    try {
      await page.goto(url(path), { waitUntil: "commit" });
      await expect(page.locator("html")).toHaveAttribute("data-first-background", light);
      await expect(page.locator("html")).toHaveAttribute("data-first-text", dark);
    } finally {
      gate.resolve();
    }
    await expect(page.locator("header button")).toBeVisible();
  });
}

test("AC4: both choices survive reload, navigation and reopening", async ({ page, context }) => {
  await page.goto(url("/"));
  for (const theme of ["light", "dark"]) {
    await page.locator("header button").click();
    expect(await page.evaluate(() => localStorage.getItem("eminzo-theme"))).toBe(theme);
    await page.reload();
    const color = theme === "light" ? light : dark;
    await expect(page.locator("html")).toHaveCSS("background-color", color);
    for (const path of paths) {
      await page.goto(url(path));
      await expect(page.locator("html")).toHaveCSS("background-color", color);
    }
    const reopened = await context.newPage();
    await reopened.goto(url("/"));
    await expect(reopened.locator("html")).toHaveCSS("background-color", color);
    await reopened.close();
  }
});

test("AC4: Back and Forward use the latest choice and localized action", async ({ page }) => {
  await page.goto(url("/"));
  const button = page.locator("header button");
  await expect(button).toHaveAccessibleName("Switch to light theme");
  await page.locator('nav.sidebar a[href$="demo-day.html"]').click();
  await expect(page).toHaveURL(url("/demo-day.html"));
  await button.click();
  await expect(button).toHaveAccessibleName("Cambiar a tema oscuro");

  await page.goBack();
  await expect(page).toHaveURL(url("/"));
  await expect(page.locator("html")).toHaveCSS("background-color", light);
  await expect(button).toHaveAccessibleName("Switch to dark theme");
  await button.click();

  await page.goForward();
  await expect(page).toHaveURL(url("/demo-day.html"));
  await expect(page.locator("html")).toHaveCSS("background-color", dark);
  await expect(button).toHaveAccessibleName("Cambiar a tema claro");
});

test("AC3, AC8: invalid preferences default to dark and only clicks write", async ({ page }) => {
  const writes: string[] = [];
  page.on("console", (message) => {
    if (message.text().startsWith("write:")) writes.push(message.text());
  });
  await page.addInitScript(() => {
    localStorage.setItem("eminzo-theme", "invalid");
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      console.log(`write:${key}=${value}`);
      save.call(this, key, value);
    };
  });
  for (const path of paths) {
    await page.goto(url(path));
    await expect(page.locator("html")).toHaveCSS("background-color", dark);
  }
  await page.reload();
  expect(writes).toEqual([]);
  await page.locator("header button").click();
  await expect.poll(() => writes).toEqual(["write:eminzo-theme=light"]);
});

for (const failure of ["access", "getItem", "setItem"] as const) {
  test(`AC8: blocked storage ${failure}`, async ({ page }) => {
    await page.addInitScript((which) => {
      const deny = () => {
        throw new DOMException("Blocked", "SecurityError");
      };
      if (which === "access") Object.defineProperty(window, "localStorage", { get: deny });
      else Storage.prototype[which] = deny;
    }, failure);
    for (const path of paths) {
      await page.goto(url(path));
      const button = page.locator("header button");
      await button.click();
      await expect(page.locator("html")).toHaveCSS("background-color", light);
      await button.click();
      await expect(page.locator("html")).toHaveCSS("background-color", dark);
    }
  });
}

test.describe("AC9: without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("dark on all pages", async ({ page }) => {
    for (const path of paths) {
      await page.goto(url(path));
      await expect(page.locator("html")).toHaveCSS("background-color", dark);
    }
  });
});
