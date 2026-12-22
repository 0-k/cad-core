import { useRef, useState, type ChangeEvent } from "react";
import { HelpOverlayHost } from "../../ui/help/HelpOverlay";
import { getCoreConfig } from "../config";
import { NeutralHeader } from "./NeutralHeader";
import "./shell.css";

const OPEN_FILE_ERROR = "Could not open that file.";

/**
 * Minimal start screen when no product Landing is registered.
 * New project / Open project only — no brand art, links, or copy.
 */
export function NeutralLaunch({ onEnterApp }: { onEnterApp: () => void }) {
  const { appTitle, onNewProject, onOpenProjectJson } = getCoreConfig();
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const onFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      onOpenProjectJson?.(text, file.name);
      setError(null);
      onEnterApp();
    } catch {
      setError(OPEN_FILE_ERROR);
    }
  };

  return (
    <>
      <NeutralHeader />
      <HelpOverlayHost />
      <div className="core-launch">
        <div className="core-launch__card">
          <h1 className="core-launch__title">{appTitle}</h1>
          <p className="core-launch__hint">
            Start a sketch or open a saved JSON or DXF document.
          </p>
          <div className="core-launch__actions">
            <button
              type="button"
              className="core-launch__btn core-launch__btn--primary"
              onClick={() => {
                onNewProject?.();
                onEnterApp();
              }}
            >
              New project
            </button>
            <button
              type="button"
              className="core-launch__btn"
              onClick={() => fileRef.current?.click()}
            >
              Open project
            </button>
          </div>
          <p
            className="core-launch__error"
            role={error ? "alert" : undefined}
            aria-live="polite"
            aria-hidden={error ? undefined : true}
          >
            {error ?? "\u00a0"}
          </p>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json,.dxf,application/dxf"
            className="core-launch__file"
            aria-label="Open project file"
            onChange={onFileChange}
          />
        </div>
      </div>
    </>
  );
}
