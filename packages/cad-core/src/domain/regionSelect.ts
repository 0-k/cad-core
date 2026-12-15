/**
 * Screen-space rectangle / lasso inclusion and multi-select merge.
 * Geometry hashes are not involved — runtime 3D selection only.
 */

import {
  itemMatchesFilter,
  sceneSelectionKey,
  type SceneSelectionItem,
} from "./sceneSelection";
import type { SelectionFilter } from "./topology";

export type ScreenPt = { x: number; y: number };

export type RegionShape =
  | { kind: "rect"; x0: number; y0: number; x1: number; y1: number }
  | { kind: "lasso"; points: readonly ScreenPt[] };

export function normalizeRect(shape: Extract<RegionShape, { kind: "rect" }>): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  return {
    minX: Math.min(shape.x0, shape.x1),
    minY: Math.min(shape.y0, shape.y1),
    maxX: Math.max(shape.x0, shape.x1),
    maxY: Math.max(shape.y0, shape.y1),
  };
}

export function regionBounds(shape: RegionShape): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} | null {
  if (shape.kind === "rect") return normalizeRect(shape);
  if (shape.points.length === 0) return null;
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const p of shape.points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
}

export function pointInRect(p: ScreenPt, shape: Extract<RegionShape, { kind: "rect" }>): boolean {
  const r = normalizeRect(shape);
  return p.x >= r.minX && p.x <= r.maxX && p.y >= r.minY && p.y <= r.maxY;
}

/** Even-odd ray test. Degenerate (fewer than 3 vertices) lassos contain nothing. */
export function pointInPolygon(p: ScreenPt, points: readonly ScreenPt[]): boolean {
  if (points.length < 3) return false;
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i]!;
    const b = points[j]!;
    const crosses =
      a.y > p.y !== b.y > p.y &&
      p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y + 0) + a.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

export function pointInRegion(p: ScreenPt, shape: RegionShape): boolean {
  if (shape.kind === "rect") return pointInRect(p, shape);
  return pointInPolygon(p, shape.points);
}

/**
 * Union `added` into `current`. Matching filter only; already-selected
 * keys stay (box/lasso never toggles off).
 */
export function mergeSceneSelection(
  current: readonly SceneSelectionItem[],
  added: readonly SceneSelectionItem[],
  filter: SelectionFilter,
): SceneSelectionItem[] {
  const out = [...current];
  const keys = new Set(current.map(sceneSelectionKey));
  for (const item of added) {
    if (!itemMatchesFilter(item, filter)) continue;
    const key = sceneSelectionKey(item);
    if (keys.has(key)) continue;
    keys.add(key);
    out.push(item);
  }
  return out;
}

/** Pack a 1-based pick id into 8-bit RGB (0 is empty). */
export function packPickId(id: number): [number, number, number] {
  const n = Math.max(0, id | 0);
  return [n & 255, (n >> 8) & 255, (n >> 16) & 255];
}

export function unpackPickId(r: number, g: number, b: number): number {
  return (r & 255) | ((g & 255) << 8) | ((b & 255) << 16);
}

/**
 * Unique pick ids whose pixels lie inside `shape`. `originX/Y` is the
 * canvas-pixel origin of the `width×height` RGBA buffer.
 */
export function collectIdsInsideShape(
  rgba: Uint8Array,
  width: number,
  height: number,
  originX: number,
  originY: number,
  shape: RegionShape,
): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!pointInRegion({ x: originX + x, y: originY + y }, shape)) continue;
      const i = (y * width + x) * 4;
      const id = unpackPickId(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!);
      if (id === 0 || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/** Live Shift+drag region, including after Escape until pointerup. */
export type RegionDragState = { cancelled: boolean };

/** Block orbit/pan for the rest of this pointer gesture. */
export function regionDragBlocksCamera(
  drag: RegionDragState | null,
): boolean {
  return drag != null;
}

/** Draw/update the dashed overlay only while the region is still live. */
export function regionDragShouldDrawOverlay(
  drag: RegionDragState | null,
): boolean {
  return drag != null && !drag.cancelled;
}
