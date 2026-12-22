import { useEffect, useState } from "react";

export const TOOL_BUTTON_DISPLAYS = ["icons", "icons-and-text", "text"] as const;
export type ToolButtonDisplay = (typeof TOOL_BUTTON_DISPLAYS)[number];

export const DEFAULT_TOOL_BUTTON_DISPLAY: ToolButtonDisplay = "icons-and-text";
export const TOOL_BUTTON_DISPLAY_KEY = "cad.toolButtonDisplay";
export const TOOL_BUTTON_DISPLAY_EVENT = "cad.toolButtonDisplay";

export function isToolButtonDisplay(
  value: string | null | undefined,
): value is ToolButtonDisplay {
  return (
    value === "icons" || value === "icons-and-text" || value === "text"
  );
}

export function readToolButtonDisplay(): ToolButtonDisplay {
  if (typeof window === "undefined") return DEFAULT_TOOL_BUTTON_DISPLAY;
  try {
    const saved = localStorage.getItem(TOOL_BUTTON_DISPLAY_KEY);
    if (isToolButtonDisplay(saved)) return saved;
  } catch {
    /* storage can be blocked */
  }
  return DEFAULT_TOOL_BUTTON_DISPLAY;
}

export function writeToolButtonDisplay(next: ToolButtonDisplay) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(TOOL_BUTTON_DISPLAY_KEY, next);
  } catch {
    /* storage can be blocked */
  }
  window.dispatchEvent(
    new CustomEvent(TOOL_BUTTON_DISPLAY_EVENT, { detail: { display: next } }),
  );
}

export function useToolButtonDisplay(): [
  ToolButtonDisplay,
  (next: ToolButtonDisplay) => void,
] {
  const [display, setDisplay] = useState<ToolButtonDisplay>(() =>
    readToolButtonDisplay(),
  );

  useEffect(() => {
    const sync = () => setDisplay(readToolButtonDisplay());
    sync();
    window.addEventListener(TOOL_BUTTON_DISPLAY_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(TOOL_BUTTON_DISPLAY_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return [display, writeToolButtonDisplay];
}
