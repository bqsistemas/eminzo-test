// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "index.html"), "utf8");
const css = readFileSync(join(here, "styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const projectMd = readFileSync(join(here, "../../factory/project.md"), "utf8");

/** Every rule whose selector mentions `.samuel` or `#samuel`. */
function samuelRules(): { selector: string; body: string }[] {
  return [...css.matchAll(/([^{}@]+)\{([^}]*)\}/g)]
    .map((m) => ({ selector: (m[1] ?? "").trim(), body: m[2] ?? "" }))
    .filter((rule) => /[.#]samuel\b/.test(rule.selector));
}

const bodyOf = (selector: string): string =>
  samuelRules().find((rule) => rule.selector === selector)?.body ?? "";

describe("samuel", () => {
  beforeEach(() => {
    document.body.innerHTML = /<body[^>]*>([\s\S]*)<\/body>/.exec(html)?.[1] ?? "";
  });

  it("AC1: .sidebar-links has one a[href='#samuel'] with text Samuel and lang es", () => {
    const links = document.querySelectorAll('a[href="#samuel"]');
    expect(links).toHaveLength(1);
    const link = links[0] as HTMLElement;
    expect(link.closest("nav.sidebar .sidebar-links")).not.toBeNull();
    expect(link.textContent?.trim()).toBe("Samuel");
    expect(link.getAttribute("lang")).toBe("es");
  });

  it("AC2: main.panel has one aside#samuel, lang es, with the exact text and no controls", () => {
    expect(document.querySelectorAll('[id="samuel"]')).toHaveLength(1);
    const block = document.querySelector("main.panel aside#samuel") as HTMLElement;
    expect(block).not.toBeNull();
    expect(block.getAttribute("lang")).toBe("es");
    expect(block.textContent?.trim()).toBe("Bienvenido Samuel");
    expect(block.children).toHaveLength(0);
  });

  it("AC3 and AC4: the block is hidden by default and only :target shows it", () => {
    const block = document.querySelector("aside#samuel") as HTMLElement;
    expect(block.classList.contains("samuel")).toBe(true);
    expect(samuelRules().map((rule) => rule.selector)).toEqual([".samuel", ".samuel:target"]);
    expect(bodyOf(".samuel")).toMatch(/display:\s*none/);
    expect(bodyOf(".samuel:target")).toMatch(/display:\s*block/);
  });

  it("AC3: the open block aligns right in the flow and takes its colours from variables", () => {
    const shown = bodyOf(".samuel:target");
    expect(shown).toMatch(/margin-left:\s*auto/);
    expect(shown).not.toMatch(/position\s*:/);
    expect(shown).toMatch(/border:[^;]*var\(--color-[\w-]+\)/);
    expect(shown).toMatch(/background-color:\s*var\(--color-[\w-]+\)/);
    expect(shown).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });

  it("AC5: project.md describes the entry and the block in the UI contract and the Module map", () => {
    const line = projectMd.split("\n").find((l) => l.startsWith("- Samuel:")) ?? "";
    expect(line).toContain('a[href="#samuel"]');
    expect(line).toContain("aside#samuel");
    expect(line).toContain("Bienvenido Samuel");
    expect(projectMd).toContain("- `src/web/samuel.test.ts`:");
  });
});
