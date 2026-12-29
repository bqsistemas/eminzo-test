// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountThemeToggle } from "./theme.ts";

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, "styles.css"), "utf8");
const PAGES = ["index.html", "related-repositories.html", "demo-day.html"] as const;
const pages = PAGES.map((name) => ({ name, html: readFileSync(join(here, name), "utf8") }));

const DARK: Record<string, string> = {
  "--color-background": "#0F172A",
  "--color-foreground": "#F8FAFC",
  "--color-card": "#1B2336",
  "--color-muted": "#272F42",
  "--color-muted-foreground": "#94A3B8",
  "--color-primary": "#1E293B",
  "--color-secondary": "#334155",
  "--color-border": "#475569",
  "--color-accent": "#22C55E",
  "--color-destructive": "#EF4444",
  "--color-ring": "#FFFFFF",
};

const LIGHT: Record<string, string> = {
  "--color-background": "#F8FAFC",
  "--color-foreground": "#0F172A",
  "--color-card": "#FFFFFF",
  "--color-muted": "#F1F5F9",
  "--color-muted-foreground": "#475569",
  "--color-primary": "#E2E8F0",
  "--color-secondary": "#CBD5E1",
  "--color-border": "#64748B",
  "--color-accent": "#15803D",
  "--color-destructive": "#B91C1C",
  "--color-ring": "#0F172A",
};

type Declaration = { selector: string; name: string; value: string };

function declarations(): Declaration[] {
  const out: Declaration[] = [];
  for (const block of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    for (const part of (block[2] ?? "").split(";")) {
      const i = part.indexOf(":");
      if (i > 0)
        out.push({
          selector: (block[1] ?? "").trim(),
          name: part.slice(0, i).trim(),
          value: part.slice(i + 1).trim(),
        });
    }
  }
  return out;
}

describe("theme palettes", () => {
  it("AC-1, AC3: the 11 palette variables are declared once per theme with exact values", () => {
    for (const name of Object.keys(DARK)) {
      const all = declarations().filter((d) => d.name === name);
      expect(
        all.map((d) => [d.selector, d.value.toUpperCase()]),
        name,
      ).toEqual([
        [":root", DARK[name]],
        [':root[data-theme="light"]', LIGHT[name]],
      ]);
    }
  });

  it("AC-1: no colour literal outside the palette declarations", () => {
    for (const d of declarations()) {
      if (d.name in DARK) continue;
      expect(d.value, `${d.name}: ${d.value}`).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
    }
  });

  it("AC-1, AC3: dark scheme by default, no system preference, imports, font files or urls", () => {
    expect(css).toMatch(/:root\s*\{[^}]*color-scheme:\s*dark\s*;/);
    expect(css).toMatch(/:root\[data-theme="light"\]\s*\{[^}]*color-scheme:\s*light\s*;/);
    expect(css).not.toMatch(/prefers-color-scheme/);
    expect(css).not.toMatch(/@import|@font-face|url\(/);
  });
});

/** The inline script of the head, as text. */
function headScript(html: string): string {
  const head = /<head>([\s\S]*)<\/head>/.exec(html)?.[1] ?? "";
  const inline = [...head.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  expect(inline).toHaveLength(1);
  expect(head.indexOf("<script>")).toBeLessThan(head.indexOf('rel="stylesheet"'));
  return inline[0]?.[1] ?? "";
}

function blockStorage(): void {
  vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
    throw new Error("blocked");
  });
}

const root = document.documentElement;

beforeEach(() => {
  window.localStorage.clear();
  root.removeAttribute("data-theme");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("theme head script", () => {
  const run = () => new Function(headScript(pages[0]?.html ?? ""))();

  it("AC5: is classic, before the stylesheet and identical in the three pages", () => {
    const scripts = pages.map((p) => headScript(p.html));
    expect(scripts[0]?.trim()).not.toBe("");
    expect(new Set(scripts).size).toBe(1);
  });

  it("AC5: applies a stored light theme", () => {
    window.localStorage.setItem("theme", "light");
    run();
    expect(root.getAttribute("data-theme")).toBe("light");
  });

  it("AC3: leaves the page dark and stores nothing without a valid choice", () => {
    run();
    expect(root.hasAttribute("data-theme")).toBe(false);
    expect(window.localStorage.length).toBe(0);
    for (const value of ["dark", "blue", ""]) {
      window.localStorage.setItem("theme", value);
      run();
      expect(root.hasAttribute("data-theme"), value).toBe(false);
    }
  });

  it("AC4: does not throw when the storage is blocked", () => {
    blockStorage();
    expect(run).not.toThrow();
    expect(root.hasAttribute("data-theme")).toBe(false);
  });
});

describe.each(pages)("theme button of $name", ({ name, html }) => {
  const [toLight, toDark] =
    name === "index.html"
      ? ["Switch to light theme", "Switch to dark theme"]
      : ["Cambiar a tema claro", "Cambiar a tema oscuro"];

  function button(): HTMLButtonElement {
    const body = /<body[^>]*>([\s\S]*)<\/body>/.exec(html)?.[1] ?? "";
    document.body.innerHTML = body;
    const found = document.querySelectorAll<HTMLButtonElement>("header.site-header button");
    expect(found).toHaveLength(1);
    return found[0] as HTMLButtonElement;
  }

  it("AC8, AC7: is hidden in the HTML, with a name and two hidden inline icons", () => {
    const el = button();
    expect(el.id).toBe("theme-toggle");
    expect(el.getAttribute("type")).toBe("button");
    expect(el.hasAttribute("hidden")).toBe(true);
    expect(el.getAttribute("aria-label")).toBe(toLight);
    const icons = [...el.querySelectorAll("svg")];
    expect(icons).toHaveLength(2);
    for (const icon of icons) expect(icon.getAttribute("aria-hidden")).toBe("true");
  });

  it("AC2, AC3, AC7: switches the theme and the name, and stores only on click", () => {
    const el = button();
    mountThemeToggle(el);
    expect(el.hidden).toBe(false);
    expect(el.getAttribute("aria-label")).toBe(toLight);
    expect(window.localStorage.length).toBe(0);

    el.click();
    expect(root.getAttribute("data-theme")).toBe("light");
    expect(el.getAttribute("aria-label")).toBe(toDark);
    expect(window.localStorage.getItem("theme")).toBe("light");

    el.click();
    expect(root.hasAttribute("data-theme")).toBe(false);
    expect(el.getAttribute("aria-label")).toBe(toLight);
    expect(window.localStorage.getItem("theme")).toBe("dark");
    expect(window.localStorage.length).toBe(1);
  });

  it("AC7: is named after the dark theme when the page opens in light", () => {
    root.setAttribute("data-theme", "light");
    const el = button();
    mountThemeToggle(el);
    expect(el.getAttribute("aria-label")).toBe(toDark);
  });
});

describe("theme button", () => {
  function mounted(): HTMLButtonElement {
    const el = document.createElement("button");
    el.setAttribute("data-label-light", "to light");
    el.setAttribute("data-label-dark", "to dark");
    mountThemeToggle(el);
    return el;
  }

  function pageshow(persisted: boolean): void {
    window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted }));
  }

  it("AC4: works when the storage is blocked", () => {
    blockStorage();
    const el = mounted();
    el.click();
    expect(root.getAttribute("data-theme")).toBe("light");
    pageshow(true);
    expect(root.getAttribute("data-theme")).toBe("light");
    el.click();
    expect(root.hasAttribute("data-theme")).toBe(false);
  });

  it("AC4: a page restored from the back/forward cache takes the stored theme", () => {
    const el = mounted();
    window.localStorage.setItem("theme", "light");
    pageshow(false);
    expect(root.hasAttribute("data-theme")).toBe(false);
    pageshow(true);
    expect(root.getAttribute("data-theme")).toBe("light");
    expect(el.getAttribute("aria-label")).toBe("to dark");
    window.localStorage.setItem("theme", "dark");
    pageshow(true);
    expect(root.hasAttribute("data-theme")).toBe(false);
  });
});
