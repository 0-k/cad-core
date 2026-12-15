import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../components/ui/button";
import type { NewLayerDialogResult } from "../domain/newLayerChoice";
import type { SketchPlaneId } from "../domain/types";

type PlaneOption = SketchPlaneId | "pickFace" | "pickPoints";

export function NewLayerPlaneDialog({
  onClose,
}: {
  onClose: (result: NewLayerDialogResult) => void;
}) {
  const titleId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [option, setOption] = useState<PlaneOption>("top");
  const [offsetMm, setOffsetMm] = useState(0);

  useEffect(() => {
    formRef.current?.querySelector("input")?.focus();
  }, []);

  const confirm = () => {
    if (option === "pickFace") {
      onClose({ kind: "pickFace" });
      return;
    }
    if (option === "pickPoints") {
      onClose({ kind: "pickPoints" });
      return;
    }
    onClose({
      kind: "principal",
      plane: option,
      offsetMm: Number.isFinite(offsetMm) ? offsetMm : 0,
    });
  };

  return createPortal(
    <div
      className="new-layer-plane-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose({ kind: "cancel" });
      }}
    >
      <form
        ref={formRef}
        className="new-layer-plane-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={(e) => {
          e.preventDefault();
          confirm();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            onClose({ kind: "cancel" });
          }
        }}
      >
        <h2 id={titleId} className="new-layer-plane-title">
          Sketch plane
        </h2>
        <p className="new-layer-plane-lead">
          Where should the new layer sit?
        </p>
        <fieldset className="new-layer-plane-options">
          <legend className="sr-only">Plane</legend>
          {(
            [
              ["top", "Top"],
              ["front", "Front"],
              ["side", "Side"],
              ["pickFace", "Pick a face"],
              ["pickPoints", "Plane from 3 points"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="new-layer-plane-option">
              <input
                type="radio"
                name="plane"
                value={value}
                checked={option === value}
                onChange={() => setOption(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        {option === "top" || option === "front" || option === "side" ? (
          <label className="new-layer-plane-offset">
            Offset (mm)
            <input
              type="number"
              step={1}
              value={offsetMm}
              onChange={(e) => {
                const n = Number(e.target.value);
                setOffsetMm(Number.isFinite(n) ? n : 0);
              }}
            />
          </label>
        ) : null}
        <div className="new-layer-plane-actions">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onClose({ kind: "cancel" })}
          >
            Cancel
          </Button>
          <Button type="submit" size="sm">
            Create
          </Button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
