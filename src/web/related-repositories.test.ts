// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const indexHtml = readFileSync(join(here, "index.html"), "utf8");
const pageHtml = readFileSync(join(here, "related-repositories.html"), "utf8");
const projectMd = readFileSync(join(here, "..", "..", "factory", "project.md"), "utf8");

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html");
}

function section(md: string, heading: string): string {
  const m = new RegExp(`^## ${heading}\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, "m").exec(md);
  return m?.[1] ?? "";
}

describe("related repositories", () => {
  it("AC-1: the sidebar has one relative link to related-repositories.html with lang es", () => {
    const doc = parse(indexHtml);
    const nav = doc.querySelector("nav.sidebar");
    const links = [...(nav?.querySelectorAll("a") ?? [])].filter((a) => {
      const href = a.getAttribute("href") ?? "";
      return new URL(href, "http://host/index.html").pathname === "/related-repositories.html";
    });
    expect(links).toHaveLength(1);
    const a = links[0] as Element;
    const href = a.getAttribute("href") ?? "";
    expect(href).not.toMatch(/^([a-z][a-z0-9+.-]*:|\/)/i);
    expect(a.getAttribute("lang")).toBe("es");
    expect(a.textContent?.trim()).not.toBe("");
    const li = a.closest("li");
    expect(li?.querySelectorAll("a")).toHaveLength(1);
    expect(li?.closest(".sidebar-group")).not.toBeNull();
    for (const id of ["greeting", "service-status", "events"]) {
      expect(nav?.querySelector(`a[href="#${id}"]`)).not.toBeNull();
    }
  });

  it("AC-2: the page is a Spanish document with only the theme scripts and button, and a link back to the panel", () => {
    const doc = parse(pageHtml);
    expect(doc.documentElement.getAttribute("lang")).toBe("es");
    expect(doc.querySelector("meta[charset]")).not.toBeNull();
    expect(doc.querySelector('meta[name="viewport"]')).not.toBeNull();
    expect(doc.title.trim()).not.toBe("");
    const sheet = doc.querySelector('link[rel="stylesheet"]');
    expect(
      new URL(sheet?.getAttribute("href") ?? "", "http://host/related-repositories.html").pathname,
    ).toBe("/styles.css");
    const h1s = doc.querySelectorAll("h1");
    expect(h1s).toHaveLength(1);
    expect(h1s[0]?.textContent?.trim()).not.toBe("");
    expect(doc.querySelector("main.panel h1")).not.toBeNull();
    const scripts = [...doc.querySelectorAll("script")];
    expect(scripts.map((s) => s.getAttribute("src"))).toEqual([null, "./theme.ts"]);
    for (const el of doc.querySelectorAll("*")) {
      expect(el.hasAttribute("style")).toBe(false);
      for (const name of el.getAttributeNames()) expect(name.startsWith("on")).toBe(false);
    }
    expect(doc.querySelectorAll("form, input, details")).toHaveLength(0);
    expect([...doc.querySelectorAll("button")].map((b) => b.id)).toEqual(["theme-toggle"]);
    expect(pageHtml).not.toContain("/api");
    const back = [...doc.querySelectorAll("a")].filter((a) => {
      const href = a.getAttribute("href") ?? "";
      if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return false;
      const p = new URL(href, "http://host/related-repositories.html").pathname;
      return p === "/index.html" || p === "/";
    });
    expect(back).toHaveLength(1);
  });

  it("AC-3: the repositories are fictional, on reserved example domains", () => {
    const doc = parse(pageHtml);
    const items = [...doc.querySelectorAll("ul.repo-list li.repo")];
    expect(items.length).toBeGreaterThanOrEqual(2);
    const names = new Set<string>();
    const okHost = (h: string) => /(^|\.)example\.(com|org|net)$/.test(h);
    for (const li of items) {
      const name = li.querySelector(".repo-name")?.textContent?.trim() ?? "";
      const url = li.querySelector(".repo-url")?.textContent?.trim() ?? "";
      expect(name).not.toBe("");
      expect(li.querySelector(".repo-description")?.textContent?.trim()).not.toBe("");
      names.add(name);
      const u = new URL(url);
      expect(u.protocol).toBe("https:");
      expect(okHost(u.hostname)).toBe(true);
      const link = li.querySelector(".repo-url a");
      if (link) expect(link.getAttribute("href")).toBe(url);
    }
    expect(names.size).toBe(items.length);
    for (const a of doc.querySelectorAll("a")) {
      const href = a.getAttribute("href") ?? "";
      if (/^[a-z][a-z0-9+.-]*:/i.test(href)) expect(okHost(new URL(href).hostname)).toBe(true);
    }
    expect(pageHtml).not.toMatch(/bqsistemas|eminzo|github\.com|gitlab\.com|bitbucket\.org/i);
  });

  it("AC-7: project.md documents the page in the UI contract and the module map", () => {
    const ui = section(projectMd, "UI contract");
    expect(ui).toContain("related-repositories.html");
    expect(ui).toMatch(/lang="es"/);
    expect(ui).not.toMatch(/One page/i);
    expect(section(projectMd, "Module map")).toMatch(/`[^`]*related-repositories\.html[^`]*`/);
  });
});
