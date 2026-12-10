// @vitest-environment happy-dom
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { formatToday, renderDemoDay } from "./demo-day.ts";

const here = dirname(fileURLToPath(import.meta.url));
const indexHtml = readFileSync(join(here, "index.html"), "utf8");
const pageHtml = readFileSync(join(here, "demo-day.html"), "utf8");

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html");
}

describe("demo day", () => {
  it("AC-1: the sidebar has a Demo Day entry with lang es to an existing demo-day.html", () => {
    const nav = parse(indexHtml).querySelector("nav.sidebar");
    const links = [...(nav?.querySelectorAll("a") ?? [])].filter(
      (a) => a.textContent?.trim() === "Demo Day",
    );
    expect(links).toHaveLength(1);
    const a = links[0] as Element;
    const href = a.getAttribute("href") ?? "";
    expect(href).not.toMatch(/^([a-z][a-z0-9+.-]*:|\/)/i);
    expect(new URL(href, "http://host/index.html").pathname).toBe("/demo-day.html");
    expect(a.getAttribute("lang")).toBe("es");
    expect(a.closest("li")?.closest(".sidebar-group")).not.toBeNull();
    expect(existsSync(join(here, "demo-day.html"))).toBe(true);
  });

  it("AC-2: the page is Spanish, shares styles, has no sidebar, links back and loads its module", () => {
    // The module script is read as text: happy-dom would try to fetch it while parsing.
    const doc = parse(pageHtml.replace(/<script[\s\S]*?<\/script>/, ""));
    expect(pageHtml).toMatch(/<script type="module" src="\.\/demo-day\.ts"><\/script>/);
    expect(doc.documentElement.getAttribute("lang")).toBe("es");
    const sheet = doc.querySelector('link[rel="stylesheet"]');
    expect(new URL(sheet?.getAttribute("href") ?? "", "http://host/demo-day.html").pathname).toBe(
      "/styles.css",
    );
    expect(doc.querySelector("nav.sidebar")).toBeNull();
    const back = [...doc.querySelectorAll("a")].filter(
      (a) =>
        new URL(a.getAttribute("href") ?? "", "http://host/demo-day.html").pathname ===
        "/index.html",
    );
    expect(back).toHaveLength(1);
    expect(doc.querySelector("#demo-day-date")?.textContent).toBe("");
    expect(doc.querySelector("noscript")).not.toBeNull();
  });

  it("AC-3: formatToday and renderDemoDay show the injected local date in Spanish", () => {
    const now = new Date(2026, 11, 10, 9, 30);
    const text = formatToday(now);
    expect(text).toContain("10");
    expect(text).toContain("diciembre");
    expect(text).toContain("2026");
    const el = document.createElement("p");
    renderDemoDay(el, now);
    expect(el.textContent).toBe(text);
  });

  it("AC-4: the text is written as text, never through innerHTML, and creates no child", () => {
    const el = document.createElement("p");
    el.innerHTML = "<b>previo</b>";
    Object.defineProperty(el, "innerHTML", {
      set() {
        throw new Error("innerHTML must not be used");
      },
    });
    const now = new Date(2026, 11, 10);
    renderDemoDay(el, now);
    expect(el.children).toHaveLength(0);
    expect(el.textContent).toBe(formatToday(now));
    // Characters that would be HTML stay literal when written with textContent.
    const hostile = document.createElement("p");
    hostile.textContent = "<img src=x onerror=alert(1)>";
    expect(hostile.children).toHaveLength(0);
    expect(hostile.textContent).toBe("<img src=x onerror=alert(1)>");
  });
});
});
