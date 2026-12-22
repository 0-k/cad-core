import { type ReactNode } from "react";
import { ChevronDown, ChevronRight, Lock, Unlock } from "lucide-react";
import { Button } from "../components/ui/button";
import { SelectNative } from "../components/ui/select-native";
import type { CadLayer } from "../domain/types";
import { useCadStore } from "../store/cadStore";
import { LayerVisibilityMenu } from "./LayerVisibilityMenu";

/** SolidWorks-style plane square thumbnail (layer color + Z cue). */
export function LayerPlaneThumb({
  color,
  offsetZMm,
  active,
}: {
  color: string;
  offsetZMm: number;
  active: boolean;
}) {
  const z = offsetZMm || 0;
  const lift = Math.max(-4, Math.min(4, z === 0 ? 0 : z > 0 ? 3 : -3));
  return (
    <svg
      width={18}
      height={18}
      viewBox="0 0 18 18"
      className="layer-plane-thumb"
      aria-hidden
    >
      <path
        d="M3.5 11.5 L9 14.2 L14.5 11.5 L9 8.8 Z"
        fill="rgba(0,0,0,0.08)"
        transform={`translate(0 ${Math.max(0, -lift) * 0.3})`}
      />
      <path
        d={`M3.5 ${11.5 - lift} L9 ${8.8 - lift} L14.5 ${11.5 - lift} L9 ${14.2 - lift} Z`}
        fill={color}
        fillOpacity={active ? 0.35 : 0.22}
        stroke={active ? "#0b5fff" : color}
        strokeWidth={active ? 1.2 : 0.9}
        strokeOpacity={0.95}
      />
      {z !== 0 && (
        <line
          x1={9}
          y1={11.5 - lift}
          x2={9}
          y2={11.5 - lift - (z > 0 ? 5 : -5)}
          stroke={active ? "#0b5fff" : "#666"}
          strokeWidth={1}
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function LayerTreeRow({
  layer,
  active,
  detailsOpen,
  onSelect,
  onToggleDetails,
  children,
}: {
  layer: CadLayer;
  active: boolean;
  detailsOpen: boolean;
  onSelect: () => void;
  onToggleDetails: () => void;
  children?: ReactNode;
}) {
  const parameters = useCadStore((s) => s.doc.parameters) ?? [];
  const updateLayer = useCadStore((s) => s.updateLayer);
  const hasChildren = !!children;

  return (
    <li
      className={
        [
          "layer-action-layer group grid cursor-pointer grid-cols-[12px_16px_16px_minmax(0,1fr)_auto] items-center gap-x-1 rounded px-1.5 py-0.5",
          active ? "bg-[var(--panel-active)]" : "hover:bg-black/[0.03]",
          detailsOpen ? "layer-row--pinned" : "",
        ]
          .filter(Boolean)
          .join(" ")
      }
      onClick={onSelect}
    >
      <button
        type="button"
        className="layer-row-toggle inline-flex h-5 w-3 items-center justify-center border-0 bg-transparent p-0 text-[var(--muted)]"
        aria-expanded={detailsOpen}
        title={
          detailsOpen
            ? hasChildren
              ? "Collapse layer"
              : "Unpin layer settings"
            : hasChildren
              ? "Expand layer"
              : "Pin layer settings"
        }
        onClick={(e) => {
          e.stopPropagation();
          onToggleDetails();
        }}
      >
        {detailsOpen ? (
          <ChevronDown size={11} aria-hidden />
        ) : (
          <ChevronRight size={11} aria-hidden />
        )}
      </button>
      <LayerPlaneThumb
        color={layer.color}
        offsetZMm={layer.offsetZMm ?? 0}
        active={active}
      />
      <input
        type="color"
        className="swatch-input"
        value={layer.color}
        title="Layer color"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => updateLayer(layer.id, { color: e.target.value })}
      />
      <span className="name truncate text-[12px] leading-5">{layer.name}</span>
      <div
        className={
          !layer.visible || layer.showPlane === false || layer.locked
            ? "layer-row-actions is-active"
            : "layer-row-actions"
        }
      >
        <LayerVisibilityMenu layer={layer} />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-5 w-5 text-[var(--muted)]"
          title={layer.locked ? "Unlock layer" : "Lock layer"}
          onClick={(e) => {
            e.stopPropagation();
            updateLayer(layer.id, { locked: !layer.locked });
          }}
        >
          {layer.locked ? <Lock size={12} /> : <Unlock size={12} />}
        </Button>
      </div>
      <div
        className="layer-row-details flex-wrap items-center gap-1 pl-4 pt-0.5 pb-1"
        onClick={(e) => e.stopPropagation()}
      >
        <SelectNative
          className="layer-width h-7 w-[52px] px-1 text-[11px]"
          title="Default stroke mm"
          value={layer.strokeWidthMm}
          onChange={(e) =>
            updateLayer(layer.id, {
              strokeWidthMm: Number(e.target.value),
            })
          }
        >
          <option value={0.25}>0.25</option>
          <option value={0.5}>0.5</option>
          <option value={0.75}>0.75</option>
          <option value={1}>1</option>
        </SelectNative>
        {layer.plane === "custom" ? (
          <span
            className="inline-flex h-7 items-center rounded border border-[var(--line)] bg-[var(--panel)] px-1.5 text-[10px] text-[var(--ink)]"
            title="Custom sketch plane (from a face or 3 points)"
          >
            Custom plane
          </span>
        ) : (
          <select
            className="h-7 rounded border border-[var(--line)] bg-[var(--panel)] px-1 text-[10px] text-[var(--ink)]"
            title="Sketch plane"
            value={layer.plane ?? "top"}
            onChange={(e) =>
              updateLayer(layer.id, {
                plane: e.target.value as "top" | "front" | "side",
              })
            }
          >
            <option value="top">Top</option>
            <option value="front">Front</option>
            <option value="side">Side</option>
          </select>
        )}
        <label
          className="inline-flex items-center gap-1 text-[11px] text-[var(--muted)]"
          title="Offset along plane normal (mm)"
        >
          <span>N</span>
          <input
            type="number"
            className="layer-z h-7 w-[56px] rounded border border-[var(--line)] bg-[var(--panel)] px-1 text-[11px] text-[var(--ink)]"
            step={1}
            value={layer.offsetZMm ?? 0}
            disabled={!!layer.offsetZParamId}
            onChange={(e) => {
              const n = Number(e.target.value);
              updateLayer(layer.id, {
                offsetZMm: Number.isFinite(n) ? n : 0,
              });
            }}
          />
        </label>
        {parameters.length > 0 && (
          <select
            className="h-7 max-w-[88px] rounded border border-[var(--line)] bg-[var(--panel)] px-1 text-[10px] text-[var(--ink)]"
            title="Bind normal offset to parameter"
            value={layer.offsetZParamId ?? ""}
            onChange={(e) =>
              updateLayer(layer.id, {
                offsetZParamId: e.target.value || undefined,
              })
            }
          >
            <option value="">N fixed</option>
            {parameters.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
      </div>
      {detailsOpen && hasChildren ? (
        <div
          className="layer-action-children"
          onClick={(e) => e.stopPropagation()}
        >
          {children}
        </div>
      ) : null}
    </li>
  );
}
