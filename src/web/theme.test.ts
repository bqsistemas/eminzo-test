// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountThemeToggle } from "./theme.ts";

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, "styles.css"), "utf8");
const PAGES = ["index.html", "related-repositories.html", "demo-day.html"] as const;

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
  "--color-border": "#94A3B8",
  "--color-accent": "#15803D",
  "--color-destructive": "#B91C1C",
  "--color-ring": "#0F172A",
};

interface Declaration {
  selector: string;
  name: string;
  value: string;
}

function declarations(): Declaration[] {
  const out: Declaration[] = [];
  for (const block of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    const selector = (block[1] ?? "").trim();
    for (const part of (block[2] ?? "").split(";")) {
      const i = part.indexOf(":");
      if (i > 0) {
        out.push({ selector, name: part.slice(0, i).trim(), value: part.slice(i + 1).trim() });
      }
    }
  }
  return out;
}

function luminance(hex: string): number {
  const channel = (start: number): number => {
    const s = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

describe("theme palettes", () => {
  it("AC1: the 11 palette variables are declared once per theme with exact values", () => {
    for (const name of Object.keys(DARK)) {
      const all = declarations().filter((d) => d.name === name);
      const found = all.map((d) => [d.selector, d.value.toUpperCase()]);
      expect(found, name).toEqual([
        [":root", DARK[name]],
        [':root[data-theme="light"]', LIGHT[name]],
      ]);
    }
  });

  it("AC1: no colour literal outside the palette declarations", () => {
    for (const d of declarations()) {
      if (d.name in DARK) continue;
      expect(d.value, `${d.name}: ${d.value}`).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
    }
  });

  it("AC1: dark is the default scheme, the system is not consulted, no imports or urls", () => {
    expect(css).toMatch(/:root\s*\{[^}]*color-scheme:\s*dark\s*;/);
    expect(css).toMatch(/:root\[data-theme="light"\]\s*\{[^}]*color-scheme:\s*light\s*;/);
    expect(css).not.toContain("prefers-color-scheme");
    expect(css).not.toMatch(/@import|@font-face|url\(/);
  });

  it.each([
    ["foreground", "background"],
    ["foreground", "card"],
    ["foreground", "secondary"],
    ["muted-foreground", "background"],
    ["muted-foreground", "card"],
    ["accent", "background"],
    ["accent", "card"],
    ["destructive", "background"],
  ])("AC4: light %s on %s has 4.5:1 contrast or more", (text, background) => {
    const a = luminance(LIGHT[`--color-${text}`] ?? "");
    const b = luminance(LIGHT[`--color-${background}`] ?? "");
    expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(4.5);
  });

  it("AC4, AC6: the button has a ring outline and no display that would defeat hidden", () => {
    const own = declarations().filter((d) => d.selector.startsWith(".theme-toggle"));
    expect(own.map((d) => d.name)).not.toContain("display");
    const focus = own.find(
      (d) => d.selector === ".theme-toggle:focus-visible" && d.name === "outline",
    );
    expect(focus?.value).toBe("2px solid var(--color-ring)");
  });
});

describe("theme markup", () => {
  const read = (page: string): string => readFileSync(join(here, page), "utf8");
  const inlineScript = (html: string): string =>
    /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "";

  it("AC3: the three pages share one inline script, before the stylesheet", () => {
    const scripts = PAGES.map((page) => inlineScript(read(page)));
    expect(scripts[0]).toContain('localStorage.getItem("landing-theme")');
    expect(new Set(scripts).size).toBe(1);
    for (const page of PAGES) {
      const html = read(page);
      expect(html.indexOf("<script>"), page).toBeLessThan(html.indexOf('rel="stylesheet"'));
    }
  });

  it.each(PAGES)("AC2, AC6: %s has one hidden, empty button first in main.panel", (page) => {
    const html = read(page);
    const body = /<body[^>]*>([\s\S]*)<\/body>/.exec(html)?.[1] ?? "";
    document.body.innerHTML = body;
    const buttons = document.querySelectorAll("button");
    expect(buttons).toHaveLength(1);
    const button = buttons[0] as HTMLButtonElement;
    expect(document.querySelector("main.panel")?.firstElementChild).toBe(button);
    expect(button.id).toBe("theme-toggle");
    expect(button.getAttribute("type")).toBe("button");
    expect(button.hasAttribute("hidden")).toBe(true);
    expect(button.textContent).toBe("");
    expect(html).toContain('<script type="module" src="./theme.ts"></script>');
    document.body.innerHTML = "";
  });
});

describe("mountThemeToggle", () => {
  const root = document.documentElement;
  let stored: string | null;
  const getItem = vi.fn((_key: string): string | null => stored);
  const setItem = vi.fn((_key: string, value: string): void => {
    stored = value;
  });

  function mount(): HTMLButtonElement {
    const button = document.createElement("button");
    button.hidden = true;
    mountThemeToggle(button);
    return button;
  }

  function pageshow(persisted: boolean): void {
    window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted }));
  }

  beforeEach(() => {
    stored = null;
    getItem.mockClear();
    setItem.mockClear();
    vi.stubGlobal("localStorage", { getItem, setItem });
    root.removeAttribute("data-theme");
    root.lang = "en";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    root.removeAttribute("data-theme");
  });

  it.each([
    ["en", "Switch to light theme", "Switch to dark theme"],
    ["es", "Cambiar a tema claro", "Cambiar a tema oscuro"],
  ])("AC2: in %s the text names the theme it switches to", (lang, toLight, toDark) => {
    root.lang = lang;
    const button = mount();
    expect(button.hidden).toBe(false);
    expect(button.textContent).toBe(toLight);
    button.click();
    expect(root.getAttribute("data-theme")).toBe("light");
    expect(button.textContent).toBe(toDark);
    button.click();
    expect(root.hasAttribute("data-theme")).toBe(false);
    expect(button.textContent).toBe(toLight);
  });

  it("AC2: the text matches a light theme already applied by the head script", () => {
    root.setAttribute("data-theme", "light");
    expect(mount().textContent).toBe("Switch to dark theme");
  });

  it("AC3: the choice is stored only when the button is pressed", () => {
    const button = mount();
    expect(setItem).not.toHaveBeenCalled();
    button.click();
    expect(setItem.mock.calls).toEqual([["landing-theme", "light"]]);
    button.click();
    expect(setItem.mock.calls[1]).toEqual(["landing-theme", "dark"]);
  });

  it("AC3: a page restored from the back/forward cache takes the stored theme", () => {
    const button = mount();
    stored = "light";
    pageshow(false);
    expect(root.hasAttribute("data-theme")).toBe(false);
    pageshow(true);
    expect(root.getAttribute("data-theme")).toBe("light");
    expect(button.textContent).toBe("Switch to dark theme");
    stored = "dark";
    pageshow(true);
    expect(root.hasAttribute("data-theme")).toBe(false);
    expect(button.textContent).toBe("Switch to light theme");
    expect(setItem).not.toHaveBeenCalled();
  });

  it("AC5: an invalid stored value is ignored", () => {
    stored = "purple";
    const button = mount();
    pageshow(true);
    expect(root.hasAttribute("data-theme")).toBe(false);
    button.click();
    expect(root.getAttribute("data-theme")).toBe("light");
  });

  it("AC5: failing storage neither throws nor stops the switch", () => {
    const fail = (): never => {
      throw new Error("storage is unavailable");
    };
    vi.stubGlobal("localStorage", { getItem: fail, setItem: fail });
    const button = mount();
    button.click();
    expect(root.getAttribute("data-theme")).toBe("light");
    pageshow(true);
    expect(root.getAttribute("data-theme")).toBe("light");
    button.click();
    expect(root.hasAttribute("data-theme")).toBe(false);
    expect(button.textContent).toBe("Switch to light theme");
  });
});
