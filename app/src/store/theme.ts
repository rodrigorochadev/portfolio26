import { create } from "zustand";
import { applyTheme, DEFAULT_THEME, storeTheme, type Theme } from "../lib/theme";

type ThemeState = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

/** The DOM's theme: by the time this module loads in the browser, `THEME_SCRIPT` has set it. */
function domTheme(): Theme {
  if (typeof document === "undefined") return DEFAULT_THEME;
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/**
 * The active theme, for code that can't follow it in CSS (e.g. the WebGL background). Markup should
 * use the `light:` variant instead, so server and client render the same.
 */
export const useTheme = create<ThemeState>((set) => ({
  theme: domTheme(),
  setTheme: (theme) => {
    applyTheme(theme);
    storeTheme(theme);
    set({ theme });
  },
}));
