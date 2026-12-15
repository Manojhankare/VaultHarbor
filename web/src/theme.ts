/** Visual preference only. Session tokens stay in sessionStorage under a different key. */
const STORAGE_KEY = "vaultharbor.web.theme";

export type ThemeChoice = "dark" | "light";

export function loadTheme(): ThemeChoice {
  try {
    return localStorage.getItem(STORAGE_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function saveTheme(theme: ThemeChoice): void {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // The vault still works if the preference cannot be stored.
  }
}

export function applyTheme(theme: ThemeChoice): void {
  document.documentElement.setAttribute("data-theme", theme);
}
