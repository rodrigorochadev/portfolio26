export type Theme = "dark" | "light";

/** Server-rendered default, used until a visitor picks a theme. */
export const DEFAULT_THEME: Theme = "dark";

export const THEME_STORAGE_KEY = "theme";

/** Browser UI color (mobile address bar) per theme; matches `--background` in globals.css. */
export const THEME_COLORS: Record<Theme, string> = {
  dark: "#000000",
  light: "#ffffff",
};

/** Sets the theme on `<html>` and the browser UI color. */
export function applyTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme]);
}

/** The stored theme, if the visitor picked one. */
export function readStoredTheme(): Theme | null {
  try {
    const theme = localStorage.getItem(THEME_STORAGE_KEY);
    return theme === "dark" || theme === "light" ? theme : null;
  } catch {
    return null;
  }
}

export function storeTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {}
}

/**
 * Runs in `<head>` while the HTML parses, so a stored theme applies before the first paint. Mirrors
 * `readStoredTheme` + `applyTheme`; a plain string, since minification would break stringified code.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}),c=${JSON.stringify(THEME_COLORS)};if(t!=="dark"&&t!=="light")return;document.documentElement.setAttribute("data-theme",t);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",c[t])}catch(e){}})()`;
