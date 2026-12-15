import { Moon, Sun } from "lucide-react";
import { useTheme } from "./ThemeProvider";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const label = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  const tip = theme === "dark" ? "Light theme" : "Dark theme";
  return (
    <button
      type="button"
      className="btn btn-ghost btn-icon btn-md theme-toggle tip"
      onClick={toggleTheme}
      aria-label={label}
      data-tip={tip}
    >
      {theme === "dark" ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
      <span className="nav-label">Theme</span>
    </button>
  );
}
