/** The same key is written in the inline script in the head of the three pages. */
export const THEME_KEY = "panel-theme";

export type Theme = "dark" | "light";

/** The saved theme, or `null` when there is none, it is not valid or the storage fails. */
export function readStoredTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
}

function storeTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Without storage the choice only lasts while the page is open.
  }
}

/** Dark is the default: it is the absence of `data-theme`. */
export function currentTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

/** Applies the theme to the page and names the button after the theme it switches to. */
export function applyTheme(theme: Theme, button: HTMLButtonElement): void {
  if (theme === "light") document.documentElement.setAttribute("data-theme", "light");
  else document.documentElement.removeAttribute("data-theme");
  const next: Theme = theme === "light" ? "dark" : "light";
  button.textContent = button.getAttribute(`data-label-${next}`);
}

/** Shows the button and makes it switch the theme; only using it saves a choice. */
export function mountThemeToggle(button: HTMLButtonElement): void {
  applyTheme(currentTheme(), button);
  button.addEventListener("click", () => {
    const next: Theme = currentTheme() === "light" ? "dark" : "light";
    applyTheme(next, button);
    storeTheme(next);
  });
  // A page restored by Back or Forward does not run the head script again.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    const stored = readStoredTheme();
    if (stored !== null) applyTheme(stored, button);
  });
  button.hidden = false;
}

const toggle = document.querySelector<HTMLButtonElement>("#theme-toggle");
if (toggle !== null) mountThemeToggle(toggle);
