import { documentDrawingBounds } from "./bounds";
import {
  frameHashKey,
  isValidFrame,
  offsetFrame,
  principalPlaneFrame,
  type PlaneFrame,
} from "./planeFrame";
import { resolveMm } from "./parameters";
import { sheetExtentMm } from "./sheet";
import {
  normalizeSketchPlane,
  type SketchPlaneId,
} from "./sketchPlanes";
import type { CadDocument, CadLayer } from "./types";
import { DEFAULT_SHEET } from "./types";

/**
 * Whether this layer's sketch-plane rectangle (fill + outline) should be
 * drawn. Independent of entity drawing: `visible === false` hides both the
 * plane and the layer's entities; `showPlane === false` hides only the plane.
 */
export function layerShowsSketchPlaneRect(
  layer: CadLayer | undefined,
): boolean {
  if (!layer) return false;
  if (layer.visible === false) return false;
  if (layer.showPlane === false) return false;
  return true;
}

export type LayerVisibilityCommand =
  | "show"
  | "hideLayerAndContent"
  | "hideLayerOnly"
  | "showOnlyThis"
  | "showAll";

export type LayerVisibilityState = "shown" | "hidden" | "planeHidden";

export function layerVisibilityState(
  layer: CadLayer,
): LayerVisibilityState {
  if (!layer.visible) return "hidden";
  if (layer.showPlane === false) return "planeHidden";
  return "shown";
}

/** One-commit visibility choices used by the layer-row eye dropdown. */
export function applyLayerVisibilityCommand(
  layers: CadLayer[],
  layerId: string,
  command: LayerVisibilityCommand,
): CadLayer[] {
  switch (command) {
    case "show":
      return layers.map((l) =>
        l.id === layerId ? { ...l, visible: true, showPlane: true } : l,
      );
    case "hideLayerAndContent":
      return layers.map((l) =>
        l.id === layerId ? { ...l, visible: false } : l,
      );
    case "hideLayerOnly":
      return layers.map((l) =>
        l.id === layerId ? { ...l, visible: true, showPlane: false } : l,
      );
    case "showOnlyThis":
      return layers.map((l) =>
        l.id === layerId
          ? { ...l, visible: true, showPlane: true }
          : { ...l, visible: false },
      );
    case "showAll":
      return layers.map((l) => ({ ...l, visible: true }));
  }
}

/** Layer Z / normal offset from the document origin (mm). Default 0. */
export function layerOffsetZMm(
  doc: CadDocument,
  layerId: string | undefined,
): number {
  if (!layerId) return 0;
  const layer = doc.layers.find((l) => l.id === layerId);
  if (!layer) return 0;
  return resolveMm(doc, layer.offsetZMm ?? 0, layer.offsetZParamId);
}

/** Sketch plane orientation for a layer (default Top). */
export function layerPlaneId(
  doc: CadDocument,
  layerId: string | undefined,
): SketchPlaneId {
  if (!layerId) return "top";
  const layer = doc.layers.find((l) => l.id === layerId);
  return normalizeSketchPlane(layer?.plane);
}

export type LayerPlaneRect = {
  /** Center U/V in sketch mm (sheet or drawing AABB) */
  cx: number;
  cy: number;
  /** Half-extent of the square plane (mm) */
  half: number;
};

/**
 * SolidWorks-style sketch-plane square: sheet footprint when in document
 * mode, otherwise drawing AABB expanded to a square (min 40 mm).
 */
export function layerPlaneRect(doc: CadDocument): LayerPlaneRect {
  const sheet = doc.sheet ?? DEFAULT_SHEET();
  if (sheet.mode === "document") {
    const { width, height } = sheetExtentMm(
      sheet.size,
      sheet.orientation ?? "portrait",
    );
    const half = Math.max(width, height, 40) / 2;
    return { cx: width / 2, cy: height / 2, half };
  }
  const box = documentDrawingBounds(doc);
  if (!box) return { cx: 0, cy: 0, half: 40 };
  const w = box.maxX - box.minX;
  const h = box.maxY - box.minY;
  const half = Math.max(w, h, 40) / 2;
  return {
    cx: (box.minX + box.maxX) / 2,
    cy: (box.minY + box.maxY) / 2,
    half,
  };
}

/**
 * Sketch plane normal offset from the first profile entity's layer.
 * Falls back to 0 when the sketch or entities are missing.
 */
export function sketchPlaneZMm(doc: CadDocument, sketchId: string): number {
  const sketch = doc.features?.[sketchId];
  if (!sketch || sketch.kind !== "sketch") return 0;
  for (const eid of sketch.profileEntityIds) {
    const e = doc.entities[eid];
    if (!e) continue;
    return layerOffsetZMm(doc, e.layerId);
  }
  return 0;
}

/** Sketch plane id from the first profile entity's layer. */
export function sketchPlaneId(
  doc: CadDocument,
  sketchId: string,
): SketchPlaneId {
  const sketch = doc.features?.[sketchId];
  if (!sketch || sketch.kind !== "sketch") return "top";
  for (const eid of sketch.profileEntityIds) {
    const e = doc.entities[eid];
    if (!e) continue;
    return layerPlaneId(doc, e.layerId);
  }
  return "top";
}

export function layerIsCustom(
  doc: CadDocument,
  layerId: string | undefined,
): boolean {
  if (!layerId) return false;
  const layer = doc.layers.find((l) => l.id === layerId);
  return layer?.plane === "custom" && isValidFrame(layer.frame);
}

/**
 * World frame for a layer. Standard planes use `planeBasis` + offset along n.
 * Custom planes use the stored frame, then `offsetZMm` along `frame.n`.
 */
export function layerFrame(
  doc: CadDocument,
  layerId: string | undefined,
): PlaneFrame {
  const offset = layerOffsetZMm(doc, layerId);
  if (layerIsCustom(doc, layerId) && layerId) {
    const layer = doc.layers.find((l) => l.id === layerId)!;
    return offsetFrame(layer.frame!, offset);
  }
  return principalPlaneFrame(layerPlaneId(doc, layerId), offset);
}

/** Layer of the first profile entity on a sketch feature, if any. */
export function sketchLayerId(
  doc: CadDocument,
  sketchId: string,
): string | undefined {
  const sketch = doc.features?.[sketchId];
  if (!sketch || sketch.kind !== "sketch") return undefined;
  for (const eid of sketch.profileEntityIds) {
    const e = doc.entities[eid];
    if (e) return e.layerId;
  }
  return undefined;
}

/** Custom sketch frame in world (with layer offset), or null for principal planes. */
export function sketchCustomFrame(
  doc: CadDocument,
  sketchId: string,
): PlaneFrame | null {
  const layerId = sketchLayerId(doc, sketchId);
  if (!layerIsCustom(doc, layerId)) return null;
  return layerFrame(doc, layerId);
}

/**
 * Hash suffix for a stored custom frame. Empty when missing/invalid so
 * legacy `hashFeatureSolid` strings stay byte-for-byte.
 */
export function customFrameHashKey(
  frame: PlaneFrame | undefined | null,
): string {
  if (!isValidFrame(frame)) return "";
  return `:frm:${frameHashKey(frame)}`;
}

/** Hash suffix for a custom layer. Empty for principal planes. */
export function layerCustomFrameHashKey(
  doc: CadDocument,
  layerId: string | undefined,
): string {
  if (!layerId) return "";
  const layer = doc.layers.find((l) => l.id === layerId);
  if (layer?.plane !== "custom" || !isValidFrame(layer.frame)) return "";
  return customFrameHashKey(layer.frame);
}

/**
 * Hash suffix for a custom-layer sketch. Empty for principal planes so
 * legacy `hashFeatureSolid` strings stay byte-for-byte.
 */
export function sketchCustomFrameHashKey(
  doc: CadDocument,
  sketchId: string,
): string {
  return layerCustomFrameHashKey(doc, sketchLayerId(doc, sketchId));
}
