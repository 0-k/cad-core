import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { getCoreConfig } from "./core/config";
import { RootRouter } from "./routing";

/** Apply the stored light/dark preference (core default key: `cad-theme`). */
export function applyStoredTheme(): void {
  const themeKey = getCoreConfig().themeStorageKey;
  try {
    const saved = localStorage.getItem(themeKey);
    const dark =
      saved === "dark" ||
      (saved !== "light" &&
        (window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true));
    document.documentElement.classList.toggle("dark", dark);
    if (!saved) localStorage.setItem(themeKey, dark ? "dark" : "light");
  } catch {
    document.documentElement.classList.add("dark");
  }
}

/**
 * Mount the generic CAD shell (no product plug-ins).
 * Callers that register extensions must import those modules first.
 */
export function mountCadApp(container?: HTMLElement | null): void {
  applyStoredTheme();
  const root = container ?? document.getElementById("root");
  if (!root) throw new Error("CAD root element not found");
  createRoot(root).render(
    <StrictMode>
      <RootRouter />
    </StrictMode>,
  );
}
