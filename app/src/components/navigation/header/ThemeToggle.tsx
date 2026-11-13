"use client";

import { useLayoutEffect } from "react";
import { applyTheme } from "@/app/src/lib/theme";
import { useTheme } from "@/app/src/store/theme";

/**
 * Switches between dark and light. The label is picked in CSS (`light:`), not from state, so it's
 * right from the first paint and never mismatches on hydration.
 */
export default function ThemeToggle({ className }: { className?: string }) {
  // In development, Strict Mode's remount resets `<html>` to its JSX attributes, dropping the theme
  // the inline script set; put it back before paint. A no-op in production.
  useLayoutEffect(() => applyTheme(useTheme.getState().theme), []);

  const toggle = () => {
    const { theme, setTheme } = useTheme.getState();
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <button type="button" onClick={toggle} className={className}>
      <span className="light:hidden">Light mode</span>
      <span className="hidden light:inline">Dark mode</span>
    </button>
  );
}
