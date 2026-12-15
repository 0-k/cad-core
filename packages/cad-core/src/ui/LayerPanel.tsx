import { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  PanelLeftClose,
  Plus,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Panel, PanelBody, PanelHeader } from "../components/ui/panel";
import { SelectNative } from "../components/ui/select-native";
import { intentFromNewLayerDialog } from "../domain/newLayerChoice";
import { useMessages } from "../i18n";
import { useCadStore } from "../store/cadStore";
import { NewLayerPlaneDialog } from "./NewLayerPlaneDialog";

const LAYERS_COLLAPSED_KEY = "cad.layersPanelCollapsed";
const LAYER_DETAILS_KEY = "cad.layerDetailsExpanded";

function loadBool(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    return raw === "1" || raw === "true";
  } catch {
    return fallback;
  }
}

function saveBool(key: string, value: boolean) {
  try {
    localStorage.setItem(key, value ? "1" : "0");
  } catch {
    /* ignore */
  }
}

function loadExpandedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(LAYER_DETAILS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.filter((x): x is string => typeof x === "string"));
  } catch {
    return new Set();
  }
}

function saveExpandedIds(ids: Set<string>) {
  try {
    localStorage.setItem(LAYER_DETAILS_KEY, JSON.stringify([...ids]));
  } catch {
    /* ignore */
  }
}

/** SolidWorks-style plane square thumbnail (layer color + Z cue). */
function LayerPlaneThumb({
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

export function LayerPanel() {
  const layers = useCadStore((s) => s.doc.layers);
  const parameters = useCadStore((s) => s.doc.parameters) ?? [];
  const activeLayerId = useCadStore((s) => s.activeLayerId);
  const setActiveLayer = useCadStore((s) => s.setActiveLayer);
  const updateLayer = useCadStore((s) => s.updateLayer);
  const addLayer = useCadStore((s) => s.addLayer);
  const requestLayerCreatePick = useCadStore((s) => s.requestLayerCreatePick);
  const toggleLeftRail = useCadStore((s) => s.toggleLeftRail);
  const msg = useMessages();
  const [planeDialogOpen, setPlaneDialogOpen] = useState(false);

  const [panelCollapsed, setPanelCollapsed] = useState(() =>
    loadBool(LAYERS_COLLAPSED_KEY, false),
  );
  const [expandedIds, setExpandedIds] = useState<Set<string>>(loadExpandedIds);

  // Keep the active layer's detail row open so plane/N stay editable.
  useEffect(() => {
    if (!activeLayerId) return;
    setExpandedIds((prev) => {
      if (prev.has(activeLayerId)) return prev;
      const next = new Set(prev);
      next.add(activeLayerId);
      saveExpandedIds(next);
      return next;
    });
  }, [activeLayerId]);

  const togglePanel = () => {
    setPanelCollapsed((v) => {
      const next = !v;
      saveBool(LAYERS_COLLAPSED_KEY, next);
      return next;
    });
  };

  const toggleDetails = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveExpandedIds(next);
      return next;
    });
  };

  return (
    <Panel
      className={
        panelCollapsed
          ? "layer-panel layer-panel--collapsed border-r-0"
          : "layer-panel border-r-0"
      }
    >
      <PanelHeader
        title={msg.ui.layers}
        collapsed={panelCollapsed}
        onToggleCollapsed={togglePanel}
        actions={
          <>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-[var(--muted)]"
              onClick={() => setPlaneDialogOpen(true)}
              title={msg.ui.addLayer}
              aria-label={msg.ui.addLayer}
            >
              <Plus size={14} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-[var(--muted)]"
              onClick={toggleLeftRail}
              title={msg.ui.hideLayers}
              aria-label={msg.ui.hideLayers}
            >
              <PanelLeftClose size={14} />
            </Button>
          </>
        }
      />
      {!panelCollapsed && (
        <PanelBody>
          <ul className="m-0 list-none p-1">
            {layers.map((layer) => {
              const active = layer.id === activeLayerId;
              const detailsOpen = expandedIds.has(layer.id);
              return (
                <li
                  key={layer.id}
                  className={
                    [
                      "group grid cursor-pointer grid-cols-[12px_16px_16px_minmax(0,1fr)_auto] items-center gap-x-1 rounded px-1.5 py-0.5",
                      active ? "bg-[var(--panel-active)]" : "hover:bg-black/[0.03]",
                      detailsOpen ? "layer-row--pinned" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")
                  }
                  onClick={() => setActiveLayer(layer.id)}
                >
                  <button
                    type="button"
                    className="layer-row-toggle inline-flex h-5 w-3 items-center justify-center border-0 bg-transparent p-0 text-[var(--muted)]"
                    aria-expanded={detailsOpen}
                    title={
                      detailsOpen
                        ? "Unpin layer settings"
                        : "Pin layer settings"
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleDetails(layer.id);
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
                    onChange={(e) =>
                      updateLayer(layer.id, { color: e.target.value })
                    }
                  />
                  <span className="name truncate text-[12px] leading-5">
                    {layer.name}
                  </span>
                  <div
                    className={
                      !layer.visible || layer.locked
                        ? "layer-row-actions is-active"
                        : "layer-row-actions"
                    }
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5 text-[var(--muted)]"
                      title={layer.visible ? "Hide layer" : "Show layer"}
                      onClick={(e) => {
                        e.stopPropagation();
                        updateLayer(layer.id, { visible: !layer.visible });
                      }}
                    >
                      {layer.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                    </Button>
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
                </li>
              );
            })}
          </ul>
        </PanelBody>
      )}
      {planeDialogOpen && (
        <NewLayerPlaneDialog
          onClose={(result) => {
            setPlaneDialogOpen(false);
            const intent = intentFromNewLayerDialog(result);
            if (intent.action === "none") return;
            if (intent.action === "createPrincipal") {
              addLayer({
                plane: intent.plane,
                offsetMm: intent.offsetMm,
              });
              return;
            }
            requestLayerCreatePick(
              intent.action === "pickFace" ? "face" : "points",
            );
          }}
        />
      )}
    </Panel>
  );
}
