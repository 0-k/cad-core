import type { LineStyle } from "../domain/types";
import { StatusBarSlot } from "../core";
import { useMessages } from "../i18n";
import { useCadStore } from "../store/cadStore";
import { snapKindLabel } from "../viewport/snap";

export function StatusBar() {
  const cursor = useCadStore((s) => s.cursorWorld);
  const snap = useCadStore((s) => s.snap);
  const scale = useCadStore((s) => s.viewport.scale);
  const tool = useCadStore((s) => s.activeTool);
  const ortho = useCadStore((s) => s.ortho);
  const gridSnap = useCadStore((s) => s.gridSnap);
  const objectSnap = useCadStore((s) => s.objectSnap);
  const showGrid = useCadStore((s) => s.showGrid);
  const selectedIds = useCadStore((s) => s.selectedIds);
  const doc = useCadStore((s) => s.doc);
  const entityCount = doc.entityOrder.length;
  const toggleOrtho = useCadStore((s) => s.toggleOrtho);
  const toggleGridSnap = useCadStore((s) => s.toggleGridSnap);
  const toggleObjectSnap = useCadStore((s) => s.toggleObjectSnap);
  const toggleGrid = useCadStore((s) => s.toggleGrid);
  const setEntityLineStyle = useCadStore((s) => s.setEntityLineStyle);
  const msg = useMessages();

  const selStyle: LineStyle | null =
    selectedIds.length > 0
      ? (doc.entities[selectedIds[0]!]?.lineStyle ?? "solid")
      : null;

  return (
    <footer className="status-bar">
      <span className="coords">
        {cursor
          ? `${cursor.x.toFixed(2)}, ${cursor.y.toFixed(2)}`
          : "—, —"}
      </span>
      <span>
        {msg.ui.tool}: {msg.tools[tool]?.label ?? tool}
      </span>
      <span className={snap && snap.kind !== "grid" ? "snap-hot" : undefined}>
        {snap ? snapKindLabel(snap.kind) : "—"}
      </span>
      <span>
        {msg.ui.zoom} {(scale * 100).toFixed(0)}%
      </span>
      <span>
        {entityCount} {msg.ui.entities}
      </span>
      <div className="aid-toggles">
        <button
          type="button"
          className={objectSnap ? "aid on" : "aid"}
          title={msg.ui.objectSnap}
          onClick={toggleObjectSnap}
        >
          {msg.ui.osnap}
        </button>
        <button
          type="button"
          className={gridSnap ? "aid on" : "aid"}
          title={msg.ui.gridSnap}
          onClick={toggleGridSnap}
        >
          {msg.ui.snap}
        </button>
        <button
          type="button"
          className={showGrid ? "aid on" : "aid"}
          title={msg.ui.showGrid}
          onClick={toggleGrid}
        >
          {msg.ui.grid}
        </button>
        <button
          type="button"
          className={ortho ? "aid on" : "aid"}
          title={msg.ui.orthoHint}
          onClick={toggleOrtho}
        >
          {msg.ui.ortho}
        </button>
      </div>
      {selStyle && (
        <div className="aid-toggles line-style-toggles">
          {(
            [
              ["solid", "—"],
              ["dashed", "- -"],
              ["center", "-·-"],
            ] as const
          ).map(([style, label]) => (
            <button
              key={style}
              type="button"
              className={selStyle === style ? "aid on" : "aid"}
              title={`${msg.ui.lineStyle}: ${style}`}
              onClick={() => setEntityLineStyle(selectedIds, style)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <StatusBarSlot />
    </footer>
  );
}
