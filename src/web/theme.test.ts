import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");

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

describe("dark theme palette", () => {
  it("AC-1: the 11 palette variables are declared once in :root with exact values", () => {
    const root = /(^|\})\s*:root\s*\{([^}]*)\}/.exec(css)?.[2] ?? "";
    for (const [name, value] of Object.entries(PALETTE)) {
      const all = declarations().filter((d) => d.name === name);
      expect(all, name).toHaveLength(1);
      expect(all[0]?.value.toLowerCase(), name).toBe(value.toLowerCase());
      expect(root, name).toContain(`${name}:`);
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
