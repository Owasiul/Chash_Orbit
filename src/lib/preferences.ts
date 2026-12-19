"use client";

import * as React from "react";

// Small on/off preferences kept in localStorage (same pattern as src/lib/theme.ts).
const listeners = new Set<() => void>();
// Used when localStorage is unavailable (private mode, blocked storage).
const memory = new Map<string, boolean>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function read(key: string, fallback: boolean): boolean {
  if (memory.has(key)) return memory.get(key)!;
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value === "1";
  } catch {
    return fallback;
  }
}

export function setBooleanPreference(key: string, value: boolean) {
  try {
    localStorage.setItem(key, value ? "1" : "0");
    memory.delete(key);
  } catch {
    memory.set(key, value); // storage unavailable: lasts for this page only
  }
  listeners.forEach((l) => l());
}

export function useBooleanPreference(key: string, fallback = false): [boolean, (value: boolean) => void] {
  const value = React.useSyncExternalStore(
    subscribe,
    () => read(key, fallback),
    () => fallback,
  );
  const set = React.useCallback((next: boolean) => setBooleanPreference(key, next), [key]);
  return [value, set];
}

/** Whether the expert panels (NASA data, scores, comparisons) are shown. */
export const SHOW_DETAILS_KEY = "chash-orbit-show-details";
