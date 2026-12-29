const root = document.documentElement;
const toggle = document.querySelector<HTMLButtonElement>("#theme-toggle");
const labels =
  root.lang === "es"
    ? { light: "Cambiar a tema claro", dark: "Cambiar a tema oscuro" }
    : { light: "Switch to light theme", dark: "Switch to dark theme" };

function nextTheme() {
  return root.dataset.theme === "light" ? "dark" : "light";
}

if (toggle) {
  toggle.ariaLabel = labels[nextTheme()];
  toggle.hidden = false;
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    try {
      root.dataset.theme = localStorage.getItem("eminzo-theme") === "light" ? "light" : "dark";
    } catch {
      // Keep the restored document's theme when storage is unavailable.
      return;
    }
    toggle.ariaLabel = labels[nextTheme()];
  });
  toggle.addEventListener("click", () => {
    const theme = nextTheme();
    root.dataset.theme = theme;
    toggle.ariaLabel = labels[nextTheme()];
    try {
      localStorage.setItem("eminzo-theme", theme);
    } catch {
      // The selected theme remains active for this document.
    }
  });
}
