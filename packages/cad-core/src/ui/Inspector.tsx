import { PanelRightClose } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  Panel,
  PanelBody,
  PanelCollapse,
  PanelField,
  PanelHeader,
} from "../components/ui/panel";
import { SelectNative } from "../components/ui/select-native";
import { constraintLabel } from "../domain/constraints";
import {
  formatAreaMm2,
  formatLengthMm,
  formatVec3,
  formatVolumeMm3,
  inspectMultiSelection,
  inspectSelection,
  type InspectorBodyView,
  type InspectorFaceView,
  type InspectorMultiView,
  type InspectorSketchView,
} from "../domain/inspectorSelection";
import type { CadConstraint, LineStyle, Unit } from "../domain/types";
import { STROKE_WIDTH_PRESETS_MM } from "../domain/types";
import { useMessages } from "../i18n";
import { useCadStore } from "../store/cadStore";
import { SheetControls } from "./SheetControls";

function constraintTouches(
  c: CadConstraint,
  selectedIds: string[],
): boolean {
  if (c.type === "coincident" || c.type === "distance") {
    return (
      selectedIds.includes(c.a.entityId) ||
      selectedIds.includes(c.b.entityId)
    );
  }
  if (c.type === "horizontal" || c.type === "vertical") {
    return selectedIds.includes(c.entityId);
  }
  if (c.type === "tangent") {
    return (
      selectedIds.includes(c.lineEntityId) ||
      selectedIds.includes(c.circleEntityId)
    );
  }
  return (
    selectedIds.includes(c.aEntityId) ||
    selectedIds.includes(c.bEntityId)
  );
}

function Readout({ value }: { value: string }) {
  return <Input value={value} readOnly />;
}

function ColorRow({
  value,
  custom,
  onChange,
  onReset,
}: {
  value: string;
  custom: boolean;
  onChange: (hex: string) => void;
  onReset: () => void;
}) {
  return (
    <div className="body-color-row">
      <input
        type="color"
        className="swatch-input"
        value={value}
        title="Color"
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        className="body-color-reset"
        disabled={!custom}
        onClick={onReset}
      >
        Reset color
      </button>
    </div>
  );
}

function planeLabel(plane: InspectorSketchView["plane"]): string {
  if (plane === "top") return "Top";
  if (plane === "front") return "Front";
  if (plane === "side") return "Side";
  return "Custom";
}

function faceTypeLabel(type: InspectorFaceView["type"]): string {
  if (type === "planar") return "Planar";
  if (type === "cylindrical") return "Cylindrical";
  return "Other";
}

function BodyInspect({
  view,
  unit,
}: {
  view: InspectorBodyView;
  unit: Unit;
}) {
  const setBodyColor = useCadStore((s) => s.setBodyColor);
  return (
    <div className="entity-card mx-3 mt-2">
      <strong>Body</strong>
      <PanelField label="Name" className="px-0">
        <Readout value={view.name} />
      </PanelField>
      <PanelField label="Source feature" className="px-0">
        <Readout value={view.source?.name ?? "—"} />
      </PanelField>
      <PanelField label="Volume" className="px-0">
        <Readout
          value={
            view.volumeMm3 != null ? formatVolumeMm3(view.volumeMm3, unit) : "—"
          }
        />
      </PanelField>
      <PanelField label="Surface area" className="px-0">
        <Readout
          value={
            view.areaMm2 != null ? formatAreaMm2(view.areaMm2, unit) : "—"
          }
        />
      </PanelField>
      <PanelField label="Bounding box" className="px-0">
        <Readout
          value={
            view.bboxMm
              ? `${formatLengthMm(view.bboxMm.x, unit)} × ${formatLengthMm(view.bboxMm.y, unit)} × ${formatLengthMm(view.bboxMm.z, unit)}`
              : "—"
          }
        />
      </PanelField>
      <PanelField label="Faces" className="px-0">
        <Readout
          value={view.faceCount != null ? String(view.faceCount) : "—"}
        />
      </PanelField>
      <PanelField label="Color" className="px-0">
        <ColorRow
          value={view.color}
          custom={view.colorIsCustom}
          onChange={(hex) => setBodyColor(view.featureId, hex)}
          onReset={() => setBodyColor(view.featureId, null)}
        />
      </PanelField>
    </div>
  );
}

function FaceInspect({
  view,
  unit,
}: {
  view: InspectorFaceView;
  unit: Unit;
}) {
  const setFaceColor = useCadStore((s) => s.setFaceColor);
  const resetAppearanceColor = useCadStore((s) => s.resetAppearanceColor);
  const requestSketchOnSelectedFace = useCadStore(
    (s) => s.requestSketchOnSelectedFace,
  );
  const sceneCount = useCadStore((s) => s.sceneSelection.length);
  return (
    <div className="entity-card mx-3 mt-2">
      <strong>Face</strong>
      <PanelField label="Type" className="px-0">
        <Readout
          value={
            view.type === "other" && view.surfaceKind !== "unknown"
              ? `Other (${view.surfaceKind})`
              : faceTypeLabel(view.type)
          }
        />
      </PanelField>
      <PanelField label="Area" className="px-0">
        <Readout
          value={
            view.areaMm2 != null ? formatAreaMm2(view.areaMm2, unit) : "—"
          }
        />
      </PanelField>
      {view.type === "planar" && (
        <PanelField label="Normal" className="px-0">
          <Readout value={view.normal ? formatVec3(view.normal) : "—"} />
        </PanelField>
      )}
      {view.type === "cylindrical" && (
        <PanelField label="Radius" className="px-0">
          <Readout
            value={
              view.radiusMm != null ? formatLengthMm(view.radiusMm, unit) : "—"
            }
          />
        </PanelField>
      )}
      <PanelField label="Parent body" className="px-0">
        <Readout value={view.parentName} />
      </PanelField>
      <PanelField label="Color" className="px-0">
        <ColorRow
          value={view.color}
          custom={view.colorIsCustom}
          onChange={(hex) =>
            setFaceColor(view.featureId, view.faceKey, hex)
          }
          onReset={() =>
            resetAppearanceColor(view.featureId, view.faceKey)
          }
        />
      </PanelField>
      {sceneCount <= 1 && (
        <div className="px-0 pb-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!view.planar}
            title={view.planar ? undefined : "Face is not flat"}
            onClick={() => requestSketchOnSelectedFace()}
          >
            Sketch on this face
          </Button>
        </div>
      )}
    </div>
  );
}

function MultiInspect({
  view,
  unit,
}: {
  view: InspectorMultiView;
  unit: Unit;
}) {
  const setSceneAppearance = useCadStore((s) => s.setSceneAppearance);
  const parts = [
    view.bodyCount
      ? `${view.bodyCount} ${view.bodyCount === 1 ? "body" : "bodies"}`
      : null,
    view.faceCount
      ? `${view.faceCount} ${view.faceCount === 1 ? "face" : "faces"}`
      : null,
    view.sketchCount
      ? `${view.sketchCount} ${view.sketchCount === 1 ? "sketch" : "sketches"}`
      : null,
  ].filter(Boolean);
  return (
    <div className="entity-card mx-3 mt-2">
      <strong>Selection</strong>
      <PanelField label="Items" className="px-0">
        <Readout value={parts.join(" · ") || "—"} />
      </PanelField>
      {view.bodyCount > 0 && (
        <>
          <PanelField label="Total volume" className="px-0">
            <Readout
              value={
                view.volumeMm3 != null
                  ? formatVolumeMm3(view.volumeMm3, unit)
                  : "—"
              }
            />
          </PanelField>
          <PanelField label="Bounding box" className="px-0">
            <Readout
              value={
                view.bboxMm
                  ? `${formatLengthMm(view.bboxMm.x, unit)} × ${formatLengthMm(view.bboxMm.y, unit)} × ${formatLengthMm(view.bboxMm.z, unit)}`
                  : "—"
              }
            />
          </PanelField>
        </>
      )}
      {view.canColor && (
        <PanelField label="Color" className="px-0">
          <ColorRow
            value={view.color}
            custom={view.colorIsCustom}
            onChange={(hex) => setSceneAppearance(hex)}
            onReset={() => setSceneAppearance(null)}
          />
        </PanelField>
      )}
    </div>
  );
}

function SketchInspect({
  view,
  unit,
}: {
  view: InspectorSketchView;
  unit: Unit;
}) {
  const plane = planeLabel(view.plane);
  const planeDetail =
    view.plane === "custom" && view.frameOrigin
      ? `${plane} · origin ${formatVec3(view.frameOrigin)}`
      : `${plane} · offset ${formatLengthMm(view.offsetMm, unit)}`;
  return (
    <div className="entity-card mx-3 mt-2">
      <strong>Sketch</strong>
      <PanelField label="Name" className="px-0">
        <Readout value={view.name} />
      </PanelField>
      <PanelField label="Layer / plane" className="px-0">
        <Readout value={`${view.layerName} · ${planeDetail}`} />
      </PanelField>
      <PanelField label="Entities" className="px-0">
        <Readout value={String(view.entityCount)} />
      </PanelField>
      <PanelField label="Closed profiles" className="px-0">
        <Readout value={String(view.closedProfileCount)} />
      </PanelField>
      <PanelField label="Dimensions" className="px-0">
        <Readout value={String(view.dimensionCount)} />
      </PanelField>
      <PanelField label="Constraints" className="px-0">
        <Readout value={String(view.constraintCount)} />
      </PanelField>
    </div>
  );
}

export function Inspector() {
  const doc = useCadStore((s) => s.doc);
  const selectedIds = useCadStore((s) => s.selectedIds);
  const sceneSelection = useCadStore((s) => s.sceneSelection);
  const activeFeatureId = useCadStore((s) => s.activeFeatureId);
  const selectedFace = useCadStore((s) => s.selectedFace);
  const selectedFaceInfo = useCadStore((s) => s.selectedFaceInfo);
  const planViewMeshes = useCadStore((s) => s.planViewMeshes);
  const bodyMassById = useCadStore((s) => s.bodyMassById);
  const renameDoc = useCadStore((s) => s.renameDoc);
  const setEntityLineStyle = useCadStore((s) => s.setEntityLineStyle);
  const setEntityStroke = useCadStore((s) => s.setEntityStroke);
  const removeConstraint = useCadStore((s) => s.removeConstraint);
  const updateConstraint = useCadStore((s) => s.updateConstraint);
  const resolveConstraints = useCadStore((s) => s.resolveConstraints);
  const applyEntityUpdate = useCadStore((s) => s.applyEntityUpdate);
  const toggleInspector = useCadStore((s) => s.toggleInspector);
  const msg = useMessages();

  const selected = selectedIds
    .map((id) => doc.entities[id])
    .filter(Boolean);

  const relatedConstraints = (doc.constraints ?? []).filter((c) =>
    constraintTouches(c, selectedIds),
  );

  const inspectInput = {
    doc,
    activeFeatureId,
    selectedFace,
    selectedFaceInfo,
    selectedIds,
    meshes: planViewMeshes,
    bodyMassById,
  };
  const inspect =
    sceneSelection.length > 1
      ? inspectMultiSelection(sceneSelection, inspectInput)
      : inspectSelection(inspectInput);

  return (
    <Panel className="inspector">
      <PanelHeader
        title={msg.ui.inspector}
        actions={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-[var(--muted)]"
            onClick={toggleInspector}
            title={msg.ui.hideInspector}
            aria-label={msg.ui.hideInspector}
          >
            <PanelRightClose size={14} />
          </Button>
        }
      />
      <PanelBody>
        <PanelCollapse title={msg.ui.document}>
          <PanelField label={msg.ui.name}>
            <Input
              value={doc.name}
              onChange={(e) => renameDoc(e.target.value)}
            />
          </PanelField>
          <PanelField label={msg.ui.unit}>
            <Input value={doc.unit} readOnly />
          </PanelField>
        </PanelCollapse>
        <SheetControls />
        {inspect.kind === "multi" && (
          <MultiInspect view={inspect} unit={doc.unit} />
        )}
        {inspect.kind === "body" && (
          <BodyInspect view={inspect} unit={doc.unit} />
        )}
        {inspect.kind === "face" && (
          <FaceInspect view={inspect} unit={doc.unit} />
        )}
        {inspect.kind === "sketch" && (
          <SketchInspect view={inspect} unit={doc.unit} />
        )}
        {selected.length === 0 && inspect.kind === "none" && (
          <p className="px-3 pt-2 text-sm text-[var(--muted)]">
            {msg.ui.selectEntity}
          </p>
        )}
        {selected.length > 0 && (
          <>
            <PanelField label={msg.ui.lineStyle}>
              <SelectNative
                value={selected[0]!.lineStyle ?? "solid"}
                onChange={(e) =>
                  setEntityLineStyle(
                    selectedIds,
                    e.target.value as LineStyle,
                  )
                }
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="center">Center</option>
              </SelectNative>
            </PanelField>
            <PanelField label={msg.ui.thickness}>
              <SelectNative
                value={String(selected[0]!.strokeWidthMm ?? 0.25)}
                onChange={(e) =>
                  setEntityStroke(selectedIds, {
                    strokeWidthMm: Number(e.target.value),
                  })
                }
              >
                {STROKE_WIDTH_PRESETS_MM.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </SelectNative>
            </PanelField>
            <PanelField label={msg.ui.color}>
              <Input
                type="color"
                className="h-9 cursor-pointer p-1"
                value={selected[0]!.stroke ?? "#1a1a1a"}
                onChange={(e) =>
                  setEntityStroke(selectedIds, { stroke: e.target.value })
                }
              />
            </PanelField>
          </>
        )}
        {selected.map((e) => (
          <div key={e!.id} className="entity-card mx-3 mt-2">
            <strong>{e!.type}</strong>
            <code>{e!.id}</code>
            {e!.type === "line" && (
              <pre>
                {`(${e.start.x.toFixed(2)}, ${e.start.y.toFixed(2)}) → (${e.end.x.toFixed(2)}, ${e.end.y.toFixed(2)})`}
              </pre>
            )}
            {e!.type === "rect" && (
              <pre>
                {`${e.width.toFixed(2)} × ${e.height.toFixed(2)} @ (${e.origin.x.toFixed(2)}, ${e.origin.y.toFixed(2)})`}
              </pre>
            )}
            {e!.type === "circle" && (
              <pre>
                {`r ${e.radius.toFixed(2)} @ (${e.center.x.toFixed(2)}, ${e.center.y.toFixed(2)})`}
              </pre>
            )}
            {e!.type === "ellipse" && (
              <pre>
                {`rx ${e.radiusX.toFixed(2)} × ry ${e.radiusY.toFixed(2)} @ (${e.center.x.toFixed(2)}, ${e.center.y.toFixed(2)})`}
              </pre>
            )}
            {e!.type === "pill" && (
              <pre>
                {`${e.width.toFixed(2)} × ${e.height.toFixed(2)} stadium @ (${e.origin.x.toFixed(2)}, ${e.origin.y.toFixed(2)})`}
              </pre>
            )}
            {e!.type === "dimension" && (
              <pre>
                {e.shownText?.trim()
                  ? `${e.shownText} (measured ${Math.hypot(e.to.x - e.from.x, e.to.y - e.from.y).toFixed(2)} mm)`
                  : `${Math.hypot(e.to.x - e.from.x, e.to.y - e.from.y).toFixed(2)} mm`}
              </pre>
            )}
            {e!.type === "polyline" && (
              <>
                <pre>
                  {`${e.vertices.length} verts · ${e.closed ? "closed" : "open"}`}
                </pre>
                <div className="bulge-list">
                  <span className="muted px-0">Segment bulge (tan Δθ/4)</span>
                  {e.vertices.map((v, i) => {
                    const isLast = i === e.vertices.length - 1;
                    if (isLast && !e.closed) return null;
                    return (
                      <PanelField
                        key={i}
                        label={`v${i}→v${(i + 1) % e.vertices.length}`}
                        className="px-0"
                      >
                        <Input
                          type="number"
                          step={0.05}
                          value={v.bulge ?? 0}
                          onChange={(ev) => {
                            const bulge = Number(ev.target.value) || 0;
                            const vertices = e.vertices.map((vert, idx) =>
                              idx === i
                                ? {
                                    ...vert,
                                    bulge:
                                      Math.abs(bulge) < 1e-12
                                        ? undefined
                                        : bulge,
                                  }
                                : vert,
                            );
                            applyEntityUpdate({ ...e, vertices });
                          }}
                        />
                      </PanelField>
                    );
                  })}
                </div>
              </>
            )}
            {e!.type === "arc" && (
              <pre>
                {`r ${e.radius.toFixed(2)} · ${(
                  ((e.endAngle - e.startAngle) * 180) /
                  Math.PI
                ).toFixed(1)}°`}
              </pre>
            )}
            {e!.type === "text" && (
              <>
                <PanelField label={msg.ui.content} className="px-0">
                  <Input
                    value={e.content}
                    onChange={(ev) =>
                      applyEntityUpdate({ ...e, content: ev.target.value })
                    }
                  />
                </PanelField>
                <PanelField label={msg.ui.heightMm} className="px-0">
                  <Input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={e.heightMm}
                    onChange={(ev) =>
                      applyEntityUpdate({
                        ...e,
                        heightMm: Number(ev.target.value) || 5,
                      })
                    }
                  />
                </PanelField>
              </>
            )}
            {e!.type === "spline" && (
              <pre>{`${e.controlPoints.length} control points`}</pre>
            )}
          </div>
        ))}
        {(doc.constraints?.length ?? 0) > 0 && (
          <div className="entity-card mx-3 mt-2">
            <strong>Constraints</strong>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="mt-2"
              onClick={resolveConstraints}
            >
              Resolve
            </Button>
            <ul className="constraint-list">
              {(relatedConstraints.length
                ? relatedConstraints
                : doc.constraints!
              ).map((c) => (
                <li key={c.id}>
                  <span className="constraint-row">
                    {c.type === "distance" ? (
                      <>
                        Distance{" "}
                        <Input
                          className="constraint-num inline-flex h-7 w-16"
                          type="number"
                          min={0.01}
                          step={0.1}
                          value={c.distanceMm}
                          onChange={(e) =>
                            updateConstraint({
                              ...c,
                              distanceMm: Math.max(
                                0.01,
                                Number(e.target.value) || 0.01,
                              ),
                            })
                          }
                        />{" "}
                        mm
                      </>
                    ) : c.type === "angle" ? (
                      <>
                        Angle{" "}
                        <Input
                          className="constraint-num inline-flex h-7 w-16"
                          type="number"
                          min={0}
                          max={180}
                          step={0.5}
                          value={c.angleDeg}
                          onChange={(e) =>
                            updateConstraint({
                              ...c,
                              angleDeg: Math.max(
                                0,
                                Math.min(180, Number(e.target.value) || 0),
                              ),
                            })
                          }
                        />
                        °
                      </>
                    ) : (
                      constraintLabel(c)
                    )}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-[var(--muted)]"
                    onClick={() => removeConstraint(c.id)}
                  >
                    ×
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </PanelBody>
    </Panel>
  );
}
