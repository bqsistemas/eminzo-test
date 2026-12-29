const STORAGE_KEY = "theme";

type Theme = "light" | "dark";

/** The stored choice; null when there is none, it is not valid or the storage is blocked. */
function readStoredTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

function storeTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage is blocked or full: the theme still changes, it is just not remembered.
  }
}

/** Dark is the absence of `data-theme`, so the page looks the same without JavaScript. */
function currentTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

/** The button is named after what it does: the label of the other theme. */
function renderLabel(button: HTMLElement): void {
  const target = currentTheme() === "light" ? "dark" : "light";
  button.setAttribute("aria-label", button.getAttribute(`data-label-${target}`) ?? "");
}

function applyTheme(theme: Theme, button: HTMLElement): void {
  if (theme === "light") document.documentElement.setAttribute("data-theme", "light");
  else document.documentElement.removeAttribute("data-theme");
  renderLabel(button);
}

/** Connects the theme button and shows it; the head script has already applied the stored theme. */
export function mountThemeToggle(button: HTMLElement): void {
  renderLabel(button);
  button.addEventListener("click", () => {
    const next = currentTheme() === "light" ? "dark" : "light";
    applyTheme(next, button);
    storeTheme(next);
  });
  // A page restored from the back/forward cache does not run its head script again.
  window.addEventListener("pageshow", (event) => {
    const stored = event.persisted ? readStoredTheme() : null;
    if (stored !== null) applyTheme(stored, button);
  });
  button.hidden = false;
}

const toggle = document.getElementById("theme-toggle");
if (toggle !== null) mountThemeToggle(toggle);
