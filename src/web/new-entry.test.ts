// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "index.html"), "utf8");
const css = readFileSync(join(here, "styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

describe("new entry", () => {
  beforeEach(() => {
    document.body.innerHTML = /<body[^>]*>([\s\S]*)<\/body>/.exec(html)?.[1] ?? "";
  });

  it("AC1: one a[href='#new-entry'] with text new entry, sole link of its li in the Examples group", () => {
    const links = document.querySelectorAll('nav.sidebar a[href="#new-entry"]');
    expect(links).toHaveLength(1);
    const link = links[0] as HTMLElement;
    expect(link.textContent).toBe("new entry");
    expect(link.closest("li")?.querySelectorAll("a")).toHaveLength(1);
    const title = link.closest(".sidebar-group")?.querySelector(".sidebar-group-title");
    expect(title?.textContent?.trim()).toBe("Examples");
  });

  it("AC2: the panel uses the events class, hidden by default and shown only by :target", () => {
    const panel = document.querySelector("aside#new-entry");
    expect(panel?.className).toBe("events");
    expect(css).toMatch(/\.events\s*\{[^}]*display:\s*none/);
    expect(css).toMatch(/\.events:target\s*\{[^}]*display:\s*block/);
  });

  it("AC3: #new-entry exists once in main.panel with the exact text Hello, World", () => {
    expect(document.querySelectorAll('[id="new-entry"]')).toHaveLength(1);
    expect(document.querySelector("main.panel aside#new-entry")?.textContent).toBe("Hello, World");
  });

  it("AC5: one script, no controls in the sidebar or the panel, no motion", () => {
    expect(document.querySelector("aside#new-entry")?.childElementCount).toBe(0);
    expect(html.match(/<script\b/g)).toHaveLength(1);
    expect(document.querySelectorAll("nav.sidebar :is(button, details, input)")).toHaveLength(0);
    expect(css).not.toMatch(/animation|transition|@keyframes/);
  });
});
