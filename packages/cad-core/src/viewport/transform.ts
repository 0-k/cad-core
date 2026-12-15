import type { Aabb } from "../domain/bounds";
import { documentDrawingBounds } from "../domain/bounds";
import { sheetExtentMm } from "../domain/sheet";
import type {
  CadDocument,
  SheetSettings,
  Vec2,
  Viewport2D,
} from "../domain/types";

function fitAabbInViewport(
  box: Aabb,
  canvasWidth: number,
  canvasHeight: number,
  paddingPx = 56,
): Viewport2D {
  const width = Math.max(1e-6, box.maxX - box.minX);
  const height = Math.max(1e-6, box.maxY - box.minY);
  const availW = Math.max(1, canvasWidth - paddingPx * 2);
  const availH = Math.max(1, canvasHeight - paddingPx * 2);
  const scale = Math.min(availW / width, availH / height);
  return {
    center: {
      x: (box.minX + box.maxX) / 2,
      y: (box.minY + box.maxY) / 2,
    },
    scale: Math.min(200, Math.max(0.05, scale)),
  };
}

/** Center the sheet in the canvas with padding (document mode default view). */
export function fitSheetInViewport(
  sheet: SheetSettings,
  canvasWidth: number,
  canvasHeight: number,
  paddingPx = 56,
): Viewport2D {
  const { width, height } = sheetExtentMm(
    sheet.size,
    sheet.orientation ?? "portrait",
  );
  return fitAabbInViewport(
    { minX: 0, minY: 0, maxX: width, maxY: height },
    canvasWidth,
    canvasHeight,
    paddingPx,
  );
}

/** Fit all drawing content (entities + document sheet) in the 2D view. */
export function fitDrawingInViewport(
  doc: CadDocument,
  canvasWidth: number,
  canvasHeight: number,
  paddingPx = 56,
): Viewport2D {
  const box = documentDrawingBounds(doc);
  if (!box) {
    const sheet = doc.sheet;
    if (sheet?.mode === "document") {
      return fitSheetInViewport(sheet, canvasWidth, canvasHeight, paddingPx);
    }
    return { center: { x: 0, y: 0 }, scale: 2 };
  }
  return fitAabbInViewport(box, canvasWidth, canvasHeight, paddingPx);
}

export function screenToWorld(
  screen: Vec2,
  vp: Viewport2D,
  canvasWidth: number,
  canvasHeight: number,
): Vec2 {
  return {
    x: vp.center.x + (screen.x - canvasWidth / 2) / vp.scale,
    y: vp.center.y - (screen.y - canvasHeight / 2) / vp.scale,
  };
}

export function worldToScreen(
  world: Vec2,
  vp: Viewport2D,
  canvasWidth: number,
  canvasHeight: number,
): Vec2 {
  return {
    x: canvasWidth / 2 + (world.x - vp.center.x) * vp.scale,
    y: canvasHeight / 2 - (world.y - vp.center.y) * vp.scale,
  };
}

export function zoomAt(
  vp: Viewport2D,
  screenFocus: Vec2,
  factor: number,
  canvasWidth: number,
  canvasHeight: number,
): Viewport2D {
  const before = screenToWorld(screenFocus, vp, canvasWidth, canvasHeight);
  const nextScale = Math.min(200, Math.max(0.05, vp.scale * factor));
  const next: Viewport2D = { ...vp, scale: nextScale };
  const after = screenToWorld(screenFocus, next, canvasWidth, canvasHeight);
  return {
    scale: nextScale,
    center: {
      x: vp.center.x + (before.x - after.x),
      y: vp.center.y + (before.y - after.y),
    },
  };
}
