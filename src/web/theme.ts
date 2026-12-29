type Theme = "dark" | "light";

/** Also written in the inline head script of every page, which runs before the first paint. */
const STORAGE_KEY = "landing-theme";

/** Button text by page language and by the theme the button switches to. */
const LABELS: Record<"en" | "es", Record<Theme, string>> = {
  en: { light: "Switch to light theme", dark: "Switch to dark theme" },
  es: { light: "Cambiar a tema claro", dark: "Cambiar a tema oscuro" },
};

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function otherTheme(): Theme {
  return currentTheme() === "light" ? "dark" : "light";
}

/** The stored choice, or null when there is none, it is invalid or the storage is unavailable. */
function readStoredTheme(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

function storeTheme(theme: Theme): void {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage is unavailable: the theme still changes in this page.
  }
}

/** Dark is the default palette, so it is the absence of the attribute. */
function applyTheme(theme: Theme, button: HTMLElement): void {
  if (theme === "light") document.documentElement.dataset.theme = "light";
  else delete document.documentElement.dataset.theme;
  renderLabel(button);
}

function renderLabel(button: HTMLElement): void {
  const lang = document.documentElement.lang === "es" ? "es" : "en";
  button.textContent = LABELS[lang][otherTheme()];
}

/** Shows the button and makes it switch the theme; only a click stores the choice. */
export function mountThemeToggle(button: HTMLElement): void {
  renderLabel(button);
  button.hidden = false;
  button.addEventListener("click", () => {
    const theme = otherTheme();
    applyTheme(theme, button);
    storeTheme(theme);
  });
  // A page restored from the back/forward cache does not run the head script again.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    const theme = readStoredTheme();
    if (theme !== null) applyTheme(theme, button);
  });
}

const toggle = document.querySelector<HTMLElement>("#theme-toggle");
if (toggle !== null) mountThemeToggle(toggle);
