import { useSyncExternalStore } from "react";

// Theme preference: "system" (follow the OS), "light" or "dark". index.html applies the
// stored choice before the first paint; this module keeps it in sync afterwards.
const storageKey = "theme";
const media = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set();

function readPreference() {
  const stored = localStorage.getItem(storageKey);
  return stored === "light" || stored === "dark" ? stored : "system";
}

let preference = readPreference();

function applyTheme() {
  const isDark = preference === "dark" || (preference === "system" && media.matches);
  document.documentElement.classList.toggle("dark", isDark);
}

media.addEventListener("change", () => {
  if (preference === "system") {
    applyTheme();
  }
});

applyTheme();

export function setThemePreference(next) {
  preference = next;
  if (next === "system") {
    localStorage.removeItem(storageKey);
  } else {
    localStorage.setItem(storageKey, next);
  }
  applyTheme();
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useThemePreference() {
  return useSyncExternalStore(subscribe, () => preference);
}
