"use client";

import * as React from "react";

// Aster themes are switched with the data-theme attribute on <html>.
// The initial value is set before paint by the script in src/app/layout.tsx.
export type Theme = "light" | "dark";

const STORAGE_KEY = "chash-orbit-theme";
const listeners = new Set<() => void>();

function readTheme(): Theme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

export function setTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // storage unavailable (private mode): the choice lasts for this page only
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme(): [Theme, (theme: Theme) => void] {
  const theme = React.useSyncExternalStore(subscribe, readTheme, () => "light" as Theme);
  return [theme, setTheme];
}
