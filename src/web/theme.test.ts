// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, "styles.css"), "utf8");

const PALETTE: Record<string, string> = {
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

function declarations(): { name: string; value: string }[] {
  const out: { name: string; value: string }[] = [];
  for (const block of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/\{([^{}]*)\}/g)) {
    for (const part of (block[1] ?? "").split(";")) {
      const i = part.indexOf(":");
      if (i > 0) out.push({ name: part.slice(0, i).trim(), value: part.slice(i + 1).trim() });
    }
  }
  return out;
}

describe("theme palettes", () => {
  it("AC3, AC11: preserve the dark palette and override each colour once for light", () => {
    const root = /(^|\})\s*:root\s*\{([^}]*)\}/.exec(css)?.[2] ?? "";
    const light = /:root\[data-theme="light"\]\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(light).toContain("color-scheme: light");
    expect(light).toContain("--color-background: #f8fafc");
    expect(light).toContain("--color-card: #ffffff");
    expect(light).toContain("--color-foreground: #0f172a");
    for (const [name, value] of Object.entries(PALETTE)) {
      expect(
        declarations().filter((d) => d.name === name),
        name,
      ).toHaveLength(2);
      expect(root.toUpperCase()).toContain(`${name.toUpperCase()}: ${value};`);
      expect(light).toContain(`${name}:`);
    }
  });

  it("AC-1: no colour literal outside the palette declarations", () => {
    for (const d of declarations()) {
      if (d.name in PALETTE) continue;
      expect(d.value, `${d.name}: ${d.value}`).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
    }
  });

  it("AC-1: dark colour scheme, no imports, font files or urls", () => {
    expect(css).toMatch(/:root\s*\{[^}]*color-scheme:\s*dark\s*;/);
    expect(css).not.toMatch(/@import|@font-face|url\(/);
  });
});

describe("theme control", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
    document.body.replaceChildren();
    delete document.documentElement.dataset.theme;
  });

  for (const file of ["index", "demo-day", "related-repositories"]) {
    it(`AC2, AC4, AC7, AC8: ${file} switches and writes only on activation`, async () => {
      const html = readFileSync(join(here, `${file}.html`), "utf8");
      const doc = new DOMParser().parseFromString(html, "text/html");
      const button = doc.querySelector<HTMLButtonElement>("header button");
      if (!button) throw new Error("Missing theme button");
      document.body.append(button);
      document.documentElement.lang = doc.documentElement.lang;
      const setItem = vi.fn();
      const getItem = vi.fn();
      vi.stubGlobal("localStorage", { getItem, setItem });
      const lifecycle = new EventTarget();
      vi.stubGlobal("window", lifecycle);
      await import("./theme.ts");
      expect(setItem).not.toHaveBeenCalled();
      expect(button.hidden).toBe(false);
      const english = file === "index";
      expect(button.ariaLabel).toBe(english ? "Switch to light theme" : "Cambiar a tema claro");
      button.click();
      expect(document.documentElement.dataset.theme).toBe("light");
      expect(button.ariaLabel).toBe(english ? "Switch to dark theme" : "Cambiar a tema oscuro");
      expect(setItem).toHaveBeenCalledWith("eminzo-theme", "light");
      setItem.mockImplementation(() => {
        throw new Error("Storage blocked");
      });
      button.click();
      expect(document.documentElement.dataset.theme).toBe("dark");
      expect(setItem).toHaveBeenLastCalledWith("eminzo-theme", "dark");

      // Simulate a preference changed on another page while this one was cached.
      const show = (persisted: boolean) =>
        lifecycle.dispatchEvent(Object.assign(new Event("pageshow"), { persisted }));
      getItem.mockReturnValue("light");
      show(false);
      expect(getItem).not.toHaveBeenCalled();
      show(true);
      expect(getItem).toHaveBeenCalledWith("eminzo-theme");
      expect(document.documentElement.dataset.theme).toBe("light");
      expect(button.ariaLabel).toBe(english ? "Switch to dark theme" : "Cambiar a tema oscuro");
      getItem.mockImplementationOnce(() => {
        throw new Error("Storage blocked");
      });
      show(true);
      expect(document.documentElement.dataset.theme).toBe("light");
      getItem.mockReturnValue("dark");
      show(true);
      expect(document.documentElement.dataset.theme).toBe("dark");
      expect(button.ariaLabel).toBe(english ? "Switch to light theme" : "Cambiar a tema claro");
      expect(setItem).toHaveBeenCalledTimes(2);
    });
  }
});
