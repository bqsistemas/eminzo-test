// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { currentTheme, mountThemeToggle, readStoredTheme, THEME_KEY } from "./theme.ts";

const here = dirname(fileURLToPath(import.meta.url));
const read = (file: string): string => readFileSync(join(here, file), "utf8");

const PAGES = [
  ["index.html", "Switch to light theme", "Switch to dark theme"],
  ["related-repositories.html", "Cambiar a tema claro", "Cambiar a tema oscuro"],
  ["demo-day.html", "Cambiar a tema claro", "Cambiar a tema oscuro"],
] as const;

interface FakeStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function memoryStorage(initial?: string) {
  const values = new Map<string, string>();
  if (initial !== undefined) values.set(THEME_KEY, initial);
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value);
    }),
  };
}

const failingStorage: FakeStorage = {
  getItem: () => {
    throw new Error("storage is not available");
  },
  setItem: () => {
    throw new Error("storage is not available");
  },
};

/** The inline script of a page: the only one without attributes. */
function headScript(file: string): string {
  const head = /<head>([\s\S]*)<\/head>/.exec(read(file))?.[1] ?? "";
  return /<script>([\s\S]*?)<\/script>/.exec(head)?.[1] ?? "";
}

function runHeadScript(storage: FakeStorage): void {
  runInNewContext(headScript("index.html"), { document, localStorage: storage });
}

/** Puts the real markup of the page in the document and returns its button. */
function pageButton(file: string): HTMLButtonElement {
  document.body.innerHTML = /<body[^>]*>([\s\S]*)<\/body>/.exec(read(file))?.[1] ?? "";
  const button = document.querySelector<HTMLButtonElement>("#theme-toggle");
  if (button === null) throw new Error(`no #theme-toggle in ${file}`);
  return button;
}

function showPage(persisted: boolean): void {
  const event = new Event("pageshow");
  Object.defineProperty(event, "persisted", { value: persisted });
  window.dispatchEvent(event);
}

describe("theme toggle", () => {
  beforeEach(() => {
    document.documentElement.removeAttribute("data-theme");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(PAGES)("AC1: %s starts with one hidden button", (file, toLight, toDark) => {
    const button = pageButton(file);
    expect(document.querySelectorAll("button")).toHaveLength(1);
    expect(document.querySelector("main.panel")?.firstElementChild).toBe(button);
    expect(button.getAttribute("type")).toBe("button");
    expect(button.hasAttribute("hidden")).toBe(true);
    expect(button.textContent?.trim()).toBe(toLight);
    expect(button.getAttribute("data-label-light")).toBe(toLight);
    expect(button.getAttribute("data-label-dark")).toBe(toDark);
  });

  it.each(PAGES)("AC3: in %s the button switches and saves", (file, toLight, toDark) => {
    const storage = memoryStorage();
    vi.stubGlobal("localStorage", storage);
    const button = pageButton(file);

    mountThemeToggle(button);
    expect(button.hidden).toBe(false);
    expect(currentTheme()).toBe("dark");
    expect(button.textContent).toBe(toLight);
    expect(storage.setItem).not.toHaveBeenCalled();

    button.click();
    expect(currentTheme()).toBe("light");
    expect(button.textContent).toBe(toDark);
    expect(storage.values.get(THEME_KEY)).toBe("light");

    button.click();
    expect(currentTheme()).toBe("dark");
    expect(button.textContent).toBe(toLight);
    expect(storage.values.get(THEME_KEY)).toBe("dark");
  });

  it("AC3: a page restored by Back or Forward takes the last saved theme without saving", () => {
    const storage = memoryStorage();
    vi.stubGlobal("localStorage", storage);
    const button = pageButton("index.html");
    mountThemeToggle(button);

    storage.values.set(THEME_KEY, "light");
    showPage(false);
    expect(currentTheme()).toBe("dark");
    showPage(true);
    expect(currentTheme()).toBe("light");
    expect(button.textContent).toBe("Switch to dark theme");

    storage.values.set(THEME_KEY, "blue");
    showPage(true);
    expect(currentTheme()).toBe("light");
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("AC4: the three pages have the same inline script, before the styles and the modules", () => {
    const script = headScript("index.html");
    expect(script).toContain(`"${THEME_KEY}"`);
    expect(script).not.toContain("setItem");
    for (const [file] of PAGES) {
      const html = read(file);
      expect(headScript(file), file).toBe(script);
      expect(html.indexOf("<script>")).toBeLessThan(html.indexOf('rel="stylesheet"'));
      expect(html.indexOf("<script>")).toBeLessThan(html.indexOf('<script type="module"'));
      expect(html).toContain('<script type="module" src="./theme.ts"></script>');
    }
  });

  it("AC4: the inline script applies a saved light theme and the button follows it", () => {
    const storage = memoryStorage("light");
    vi.stubGlobal("localStorage", storage);
    runHeadScript(storage);
    expect(currentTheme()).toBe("light");
    const button = pageButton("index.html");
    mountThemeToggle(button);
    expect(currentTheme()).toBe("light");
    expect(button.textContent).toBe("Switch to dark theme");
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it.each([undefined, "dark", "blue", "LIGHT", ""])(
    "AC2 and AC6: the inline script stays dark when the saved value is %j",
    (value) => {
      runHeadScript(memoryStorage(value));
      expect(currentTheme()).toBe("dark");
    },
  );

  it("AC6: readStoredTheme only accepts dark and light", () => {
    for (const [value, expected] of [
      ["dark", "dark"],
      ["light", "light"],
      ["blue", null],
      ["", null],
      [undefined, null],
    ] as const) {
      vi.stubGlobal("localStorage", memoryStorage(value));
      expect(readStoredTheme()).toBe(expected);
    }
  });

  it("AC6: without storage the page is dark and the button still switches silently", () => {
    const error = vi.spyOn(console, "error");
    const warn = vi.spyOn(console, "warn");
    vi.stubGlobal("localStorage", failingStorage);
    runHeadScript(failingStorage);
    expect(currentTheme()).toBe("dark");
    expect(readStoredTheme()).toBeNull();

    const button = pageButton("index.html");
    mountThemeToggle(button);
    button.click();
    expect(currentTheme()).toBe("light");
    showPage(true);
    expect(currentTheme()).toBe("light");
    button.click();
    expect(currentTheme()).toBe("dark");
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    error.mockRestore();
    warn.mockRestore();
  });
});
