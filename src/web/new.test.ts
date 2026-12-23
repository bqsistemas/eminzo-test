// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "index.html"), "utf8");
const css = readFileSync(join(here, "styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const projectMd = readFileSync(join(here, "../../factory/project.md"), "utf8");

/** Every rule whose selector mentions `.new` or `#new`. */
function newRules(): { selector: string; body: string }[] {
  return [...css.matchAll(/([^{}@]+)\{([^}]*)\}/g)]
    .map((m) => ({ selector: (m[1] ?? "").trim(), body: m[2] ?? "" }))
    .filter((rule) => /[.#]new\b/.test(rule.selector));
}

const bodyOf = (selector: string): string =>
  newRules().find((rule) => rule.selector === selector)?.body ?? "";

describe("new", () => {
  beforeEach(() => {
    document.body.innerHTML = /<body[^>]*>([\s\S]*)<\/body>/.exec(html)?.[1] ?? "";
  });

  it("AC1: the Examples group has one a[href='#new'] with text Nuevo and lang es", () => {
    const links = document.querySelectorAll('a[href="#new"]');
    expect(links).toHaveLength(1);
    const link = links[0] as HTMLElement;
    const group = link.closest("nav.sidebar .sidebar-group");
    expect(group?.querySelector(".sidebar-group-title")?.textContent?.trim()).toBe("Examples");
    expect(link.textContent?.trim()).toBe("Nuevo");
    expect(link.getAttribute("lang")).toBe("es");
  });

  it("AC2: main.panel has one aside#new, lang es, with the exact text and no controls", () => {
    expect(document.querySelectorAll('[id="new"]')).toHaveLength(1);
    const block = document.querySelector("main.panel aside#new") as HTMLElement;
    expect(block).not.toBeNull();
    expect(block.getAttribute("lang")).toBe("es");
    expect(block.textContent?.trim()).toBe("Hola mundo");
    expect(block.children).toHaveLength(0);
  });

  it("AC3: the block is hidden by default and only :target shows it", () => {
    const block = document.querySelector("aside#new") as HTMLElement;
    expect(block.classList.contains("new")).toBe(true);
    expect(newRules().map((rule) => rule.selector)).toEqual([".new", ".new:target"]);
    expect(bodyOf(".new")).toMatch(/display:\s*none/);
    expect(bodyOf(".new:target")).toMatch(/display:\s*block/);
  });

  it("AC3: the open block aligns right in the flow and takes its colours from variables", () => {
    const shown = bodyOf(".new:target");
    expect(shown).toMatch(/margin-left:\s*auto/);
    expect(shown).not.toMatch(/position\s*:/);
    expect(shown).toMatch(/border:[^;]*var\(--color-[\w-]+\)/);
    expect(shown).toMatch(/background-color:\s*var\(--color-[\w-]+\)/);
    expect(shown).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });

  it("AC5: the project.md UI contract describes the entry and the block", () => {
    const ui = projectMd.slice(
      projectMd.indexOf("## UI contract"),
      projectMd.indexOf("## Conventions"),
    );
    const line = ui.split("\n").find((l) => l.startsWith("- New:")) ?? "";
    expect(line).toContain('a[href="#new"]');
    expect(line).toContain("Nuevo");
    expect(line).toContain("aside#new");
    expect(line).toContain("Hola mundo");
  });
});
