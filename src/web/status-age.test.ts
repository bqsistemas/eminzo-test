// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatStatusAge, showStatusAge } from "./status-age.ts";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "index.html"), "utf8");

describe("status age", () => {
  beforeEach(() => {
    document.body.innerHTML = /<body[^>]*>([\s\S]*)<\/body>/.exec(html)?.[1] ?? "";
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function ageEl(): HTMLElement {
    const el = document.querySelector<HTMLElement>("#status-age");
    if (el === null) throw new Error("no #status-age");
    return el;
  }

  it("AC-1: truncates to whole seconds and uses formatDuration", () => {
    expect(formatStatusAge(5400)).toBe("Consultado hace 5 s");
    expect(formatStatusAge(61200)).toBe("Consultado hace 1 min 1 s");
    expect(formatStatusAge(59999)).toBe("Consultado hace 59 s");
    expect(formatStatusAge(60000)).toBe("Consultado hace 1 min 0 s");
  });

  it("AC-2: below 1 s, zero or negative says 1 s and does not throw", () => {
    for (const ms of [999, 500, 0, -1, -5000]) {
      expect(formatStatusAge(ms)).toBe("Consultado hace 1 s");
    }
  });

  it("AC-3: shows the element and rewrites the text from the clock each second", () => {
    let clock = 10_000;
    const now = () => clock;
    const el = ageEl();
    showStatusAge(el, 10_000, now);
    expect(el.hidden).toBe(false);
    expect(el.textContent).toBe("Consultado hace 1 s");
    for (const [advance, text] of [
      [1000, "Consultado hace 1 s"],
      [1000, "Consultado hace 2 s"],
      [1000, "Consultado hace 3 s"],
    ] as const) {
      clock += advance;
      vi.advanceTimersByTime(advance);
      expect(el.textContent).toBe(text);
      expect(el.children).toHaveLength(0);
    }
    // The clock, not the tick count, decides: it jumps 10 s between two ticks.
    clock += 10_000;
    vi.advanceTimersByTime(1000);
    expect(el.textContent).toBe("Consultado hace 13 s");
    // A clock that goes backwards never throws.
    clock = 0;
    vi.advanceTimersByTime(1000);
    expect(el.textContent).toBe("Consultado hace 1 s");
  });

  it("AC-4: index.html has one hidden empty #status-age right after #service-version", () => {
    const el = document.querySelector("main.panel > #status-age");
    expect(document.querySelectorAll("#status-age")).toHaveLength(1);
    expect(el).not.toBeNull();
    expect(document.querySelector("#service-version")?.nextElementSibling).toBe(el);
    expect(document.querySelector("#service-status")?.nextElementSibling).toBe(
      document.querySelector("#service-version"),
    );
    expect(el?.getAttribute("lang")).toBe("es");
    expect(el?.hasAttribute("hidden")).toBe(true);
    expect(el?.textContent).toBe("");
    expect(el?.children).toHaveLength(0);
    for (const name of ["role", "aria-live", "aria-atomic", "aria-busy", "data-state"]) {
      expect(el?.hasAttribute(name)).toBe(false);
    }
  });
});
