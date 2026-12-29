import { expect, type Page, test } from "@playwright/test";
import { PANEL_DEGRADED_ENV, PANEL_DOWN_ENV, PANEL_UP_ENV } from "./ports.ts";

const FINAL_STATE_TIMEOUT_MS = 15_000;
const BACKGROUND = "rgb(15, 23, 42)";
const FOREGROUND = "rgb(248, 250, 252)";
const ACCENT = "rgb(34, 197, 94)";
const DESTRUCTIVE = "rgb(239, 68, 68)";
const RING = "rgb(255, 255, 255)";
const LIGHT_BACKGROUND = "rgb(248, 250, 252)";
const LIGHT_FOREGROUND = "rgb(15, 23, 42)";

function panelUrl(name: string): string {
  const url = process.env[name];
  if (!url) throw new Error(`${name} is not set: run the tests with \`npm run test:browser\``);
  return url;
}

function reposUrl(): string {
  return new URL("related-repositories.html", panelUrl(PANEL_UP_ENV)).href;
}

/** Contrast ratios of every visible element with its own text, in the page. */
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
      const style = getComputedStyle(el);
      if (style.visibility === "hidden") continue;
      const a = lum(parse(style.color));
      const b = lum(bgOf(el));
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 4.5) bad.push(`${el.tagName}.${el.className}: ${ratio.toFixed(2)}`);
    }
    return bad;
  });
}

async function rootColors(page: Page): Promise<[string, string]> {
  return page.evaluate(() => [
    getComputedStyle(document.documentElement).backgroundColor,
    getComputedStyle(document.body).color,
  ]) as Promise<[string, string]>;
}

test("AC-2: dark colours and 4.5:1 contrast in every panel state, events, hover and repositories", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });

  // loading: hold the status response until the check is done.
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
  expect(await rootColors(page)).toEqual([BACKGROUND, FOREGROUND]);
  expect(await lowContrast(page)).toEqual([]);
  release();

  await expect(page.locator("#service-status")).toHaveAttribute("data-state", "working", {
    timeout: FINAL_STATE_TIMEOUT_MS,
  });
  expect(await lowContrast(page)).toEqual([]);

  await page.goto(`${panelUrl(PANEL_UP_ENV)}#events`);
  await expect(page.locator("#events")).toBeVisible();
  await page.locator(".sidebar-links a").first().hover();
  expect(await lowContrast(page)).toEqual([]);

  await page.goto(panelUrl(PANEL_DOWN_ENV));
  await expect(page.locator("#service-status")).toHaveAttribute("data-state", "unavailable", {
    timeout: FINAL_STATE_TIMEOUT_MS,
  });
  expect(await lowContrast(page)).toEqual([]);

  await page.goto(reposUrl());
  expect(await rootColors(page)).toEqual([BACKGROUND, FOREGROUND]);
  expect(await lowContrast(page)).toEqual([]);
});

test("AC-7: the degraded state keeps 4.5:1 contrast on every visible text", async ({ page }) => {
  await page.goto(panelUrl(PANEL_DEGRADED_ENV));
  await expect(page.locator("#service-status")).toHaveAttribute("data-state", "degraded", {
    timeout: FINAL_STATE_TIMEOUT_MS,
  });
  expect(await lowContrast(page)).toEqual([]);
});

for (const [theme, colors] of [
  ["dark", [BACKGROUND, FOREGROUND]],
  ["light", [LIGHT_BACKGROUND, LIGHT_FOREGROUND]],
] as const) {
  test(`AC6: 4.5:1 contrast in ${theme} in every state, block, hover and page`, async ({
    page,
  }) => {
    await page.addInitScript((value) => window.localStorage.setItem("theme", value), theme);
    const check = async (what: string) => {
      expect(await rootColors(page), what).toEqual(colors);
      expect(await lowContrast(page), what).toEqual([]);
    };

    for (const [env, state] of [
      [PANEL_UP_ENV, "working"],
      [PANEL_DEGRADED_ENV, "degraded"],
      [PANEL_DOWN_ENV, "unavailable"],
    ] as const) {
      await page.goto(panelUrl(env));
      await expect(page.locator("#service-status")).toHaveAttribute("data-state", state, {
        timeout: FINAL_STATE_TIMEOUT_MS,
      });
      await check(state);
    }

    for (const id of ["events", "samuel", "new"]) {
      await page.goto(`${panelUrl(PANEL_UP_ENV)}#${id}`);
      await expect(page.locator(`#${id}`)).toBeVisible();
      await page.locator(".sidebar-links a").first().hover();
      await check(id);
    }

    await page.goto(reposUrl());
    await check("repositories");
    await page.goto(new URL("demo-day.html", panelUrl(PANEL_UP_ENV)).href);
    for (const lang of ["es", "en", "pt"]) {
      await page.locator(`#metaphor-lang-${lang}`).check();
      await check(`demo day ${lang}`);
    }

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
    await check("loading");
    release();
  });
}

for (const [name, url] of [
  ["panel", () => panelUrl(PANEL_UP_ENV)],
  ["repositories", reposUrl],
] as const) {
  test(`AC-3: every link of the ${name} page shows a ring outline on Tab focus`, async ({
    page,
  }) => {
    await page.goto(url());
    const total = await page.locator("a[href]").count();
    expect(total).toBeGreaterThan(0);
    const seen = new Set<string>();
    for (let i = 0; i < total + 5 && seen.size < total; i++) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el.tagName !== "A") return null;
        const s = getComputedStyle(el);
        return {
          href: el.getAttribute("href") ?? "",
          style: s.outlineStyle,
          width: Number.parseFloat(s.outlineWidth),
          color: s.outlineColor,
        };
      });
      if (!info) continue;
      expect(info.style).not.toBe("none");
      expect(info.width).toBeGreaterThanOrEqual(2);
      expect(info.color).toBe(RING);
      seen.add(info.href);
    }
    expect(seen.size).toBe(total);
  });
}

test("AC-4: no horizontal overflow from 375 to 1440 px", async ({ page }) => {
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const url of [`${panelUrl(PANEL_UP_ENV)}#events`, reposUrl()]) {
      await page.goto(url);
      const [scroll, client] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(scroll, `${url} at ${width}`).toBeLessThanOrEqual(client ?? 0);
    }
  }
});

test("AC-5: the status colours reinforce the text for working and unavailable", async ({
  page,
}) => {
  const colorsOf = () =>
    page.locator("#service-status").evaluate((el) => {
      const s = getComputedStyle(el);
      return [
        s.color,
        s.backgroundColor,
        s.borderTopColor,
        s.borderRightColor,
        s.borderBottomColor,
        s.borderLeftColor,
      ];
    });

  await page.goto(panelUrl(PANEL_UP_ENV));
  await expect(page.locator("#service-status")).toHaveAttribute("data-state", "working", {
    timeout: FINAL_STATE_TIMEOUT_MS,
  });
  await expect(page.locator("#service-status")).toContainText("The service is working.");
  let colors = await colorsOf();
  expect(colors).toContain(ACCENT);
  expect(colors).not.toContain(DESTRUCTIVE);

  await page.goto(panelUrl(PANEL_DOWN_ENV));
  await expect(page.locator("#service-status")).toHaveAttribute("data-state", "unavailable", {
    timeout: FINAL_STATE_TIMEOUT_MS,
  });
  await expect(page.locator("#service-status")).toContainText("The service is unavailable.");
  colors = await colorsOf();
  expect(colors).toContain(DESTRUCTIVE);
  expect(colors).not.toContain(ACCENT);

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
  colors = await colorsOf();
  expect(colors).not.toContain(ACCENT);
  expect(colors).not.toContain(DESTRUCTIVE);
  release();
});

test("AC-6: font stacks, same-origin requests and no pictographs", async ({ page }) => {
  const family = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => getComputedStyle(el).fontFamily);

  const origins: string[] = [];
  page.on("request", (req) => {
    if (req.url().startsWith("http")) origins.push(new URL(req.url()).origin);
  });

  for (const url of [panelUrl(PANEL_UP_ENV), reposUrl()]) {
    origins.length = 0;
    await page.goto(url);
    await page.waitForLoadState("networkidle");
    expect(await family("h1")).toMatch(/^"?JetBrains Mono"?,.*monospace$/);
    expect(await family("body")).toMatch(/^"?IBM Plex Sans"?,.*sans-serif$/);
    expect(await family(".panel-intro")).toMatch(/^"?IBM Plex Sans"?,.*sans-serif$/);
    expect(new Set(origins)).toEqual(new Set([new URL(url).origin]));
    // The simulated session user (AC-1 of job 047) carries the one allowed emoji.
    const text = await page.evaluate(() => {
      document.querySelector(".sidebar-user-icon")?.remove();
      return document.body.innerText;
    });
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
  }

  await page.goto(panelUrl(PANEL_UP_ENV));
  expect(await family(".sidebar-group-title")).toMatch(/^"?JetBrains Mono"?,.*monospace$/);
  expect(await family("#service-status")).toMatch(/^"?IBM Plex Sans"?,.*sans-serif$/);
  expect(await family(".sidebar-links a")).toMatch(/^"?IBM Plex Sans"?,.*sans-serif$/);
});
