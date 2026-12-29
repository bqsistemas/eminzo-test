import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const css = source.replace(/\/\*[\s\S]*?\*\//g, "");

const DARK_SELECTOR = ":root";
const LIGHT_SELECTOR = ':root[data-theme="light"]';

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
  "--color-background": "#FFFFFF",
  "--color-foreground": "#0F172A",
  "--color-card": "#F1F5F9",
  "--color-muted": "#E2E8F0",
  "--color-muted-foreground": "#475569",
  "--color-primary": "#E2E8F0",
  "--color-secondary": "#CBD5E1",
  "--color-border": "#64748B",
  "--color-accent": "#166534",
  "--color-destructive": "#B91C1C",
  "--color-ring": "#0F172A",
};

function declarations(): { selector: string; name: string; value: string }[] {
  const out: { selector: string; name: string; value: string }[] = [];
  for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = (rule[1] ?? "").trim();
    for (const part of (rule[2] ?? "").split(";")) {
      const i = part.indexOf(":");
      if (i > 0) {
        out.push({ selector, name: part.slice(0, i).trim(), value: part.slice(i + 1).trim() });
      }
    }
  }
  return out;
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const s = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one: string, other: string): number {
  const a = luminance(one);
  const b = luminance(other);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** Every text and background pair the styles use. */
const TEXT_PAIRS = [
  ["foreground", "background"],
  ["foreground", "card"],
  ["foreground", "secondary"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["accent", "background"],
  ["accent", "card"],
  ["destructive", "background"],
] as const;

describe("theme palettes", () => {
  it("AC2: only :root and the light selector declare the palette", () => {
    for (const name of Object.keys(DARK)) {
      const selectors = declarations()
        .filter((d) => d.name === name)
        .map((d) => d.selector);
      expect(selectors, name).toEqual([DARK_SELECTOR, LIGHT_SELECTOR]);
    }
  });

  it.each([
    ["dark", DARK_SELECTOR, DARK],
    ["light", LIGHT_SELECTOR, LIGHT],
  ] as const)("AC2: the %s palette has its exact values", (scheme, selector, palette) => {
    const own = declarations().filter((d) => d.selector === selector);
    expect(Object.keys(palette)).toHaveLength(11);
    for (const [name, value] of Object.entries(palette)) {
      const found = own.filter((d) => d.name === name).map((d) => d.value.toLowerCase());
      expect(found, name).toEqual([value.toLowerCase()]);
    }
    expect(own.filter((d) => d.name === "color-scheme").map((d) => d.value)).toEqual([scheme]);
  });

  it.each([
    ["dark", DARK],
    ["light", LIGHT],
  ] as const)("AC5: the %s palette keeps 4.5:1 for text and 3:1 for the ring", (_name, palette) => {
    const color = (name: string): string => palette[`--color-${name}`] ?? "";
    for (const [text, background] of TEXT_PAIRS) {
      const ratio = contrast(color(text), color(background));
      expect(ratio, `${text} on ${background}`).toBeGreaterThanOrEqual(4.5);
    }
    for (const background of ["background", "card"]) {
      const ratio = contrast(color("ring"), color(background));
      expect(ratio, `ring on ${background}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("AC-1: no colour literal outside the palette declarations", () => {
    for (const d of declarations()) {
      if (d.name in DARK) continue;
      expect(d.value, `${d.name}: ${d.value}`).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
    }
  });

  it("AC2: the styles do not follow the system theme, import anything or load fonts", () => {
    expect(css).not.toMatch(/prefers-color-scheme/);
    expect(css).not.toMatch(/@import|@font-face|url\(/);
  });
});
