import { useEffect, useRef, useState } from "react";
import { useMessages } from "../../i18n";
import {
  TOOL_BUTTON_DISPLAYS,
  useToolButtonDisplay,
  type ToolButtonDisplay,
} from "../../ui/toolButtonDisplay";
import { Button } from "../../components/ui/button";

function DisplayGlyph({
  mode,
}: {
  mode: ToolButtonDisplay;
}) {
  if (mode === "icons") {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
        <rect x="2" y="2" width="5" height="5" rx="1" fill="currentColor" />
        <rect x="9" y="2" width="5" height="5" rx="1" fill="currentColor" />
        <rect x="2" y="9" width="5" height="5" rx="1" fill="currentColor" />
        <rect x="9" y="9" width="5" height="5" rx="1" fill="currentColor" />
      </svg>
    );
  }
  if (mode === "icons-and-text") {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
        <rect x="2" y="2.5" width="4" height="4" rx="0.8" fill="currentColor" />
        <rect x="8" y="3.5" width="6" height="2" rx="0.6" fill="currentColor" />
        <rect x="2" y="9.5" width="4" height="4" rx="0.8" fill="currentColor" />
        <rect x="8" y="10.5" width="6" height="2" rx="0.6" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
      <rect x="2" y="3" width="12" height="2" rx="0.6" fill="currentColor" />
      <rect x="2" y="7" width="12" height="2" rx="0.6" fill="currentColor" />
      <rect x="2" y="11" width="8" height="2" rx="0.6" fill="currentColor" />
    </svg>
  );
}

export function ToolDisplaySwitcher({ className }: { className?: string }) {
  const msg = useMessages();
  const [display, setDisplay] = useToolButtonDisplay();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const labels: Record<ToolButtonDisplay, string> = {
    icons: msg.ui.toolButtonDisplayIcons,
    "icons-and-text": msg.ui.toolButtonDisplayIconsAndText,
    text: msg.ui.toolButtonDisplayText,
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target;
      if (t instanceof Node && rootRef.current?.contains(t)) return;
      setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={className ?? "core-header__display"}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="core-header__display-trigger"
        aria-label={msg.ui.toolButtonDisplay}
        aria-haspopup="menu"
        aria-expanded={open}
        title={labels[display]}
        onClick={() => setOpen((cur) => !cur)}
      >
        <DisplayGlyph mode={display} />
      </Button>
      {open ? (
        <div
          className="core-header__display-menu"
          role="menu"
          aria-label={msg.ui.toolButtonDisplay}
        >
          {TOOL_BUTTON_DISPLAYS.map((mode) => (
            <button
              key={mode}
              type="button"
              role="menuitemradio"
              aria-checked={display === mode}
              className="core-header__display-item"
              onClick={() => {
                setDisplay(mode);
                setOpen(false);
              }}
            >
              <span className="core-header__display-glyph">
                <DisplayGlyph mode={mode} />
              </span>
              <span>{labels[mode]}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
