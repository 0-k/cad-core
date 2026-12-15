import { sampleArc } from "./arcs";
import { samplePolylineVertices } from "./bulge";
import { sampleEllipse, samplePill } from "./ellipsePill";
import { sampleCatmullRom } from "./spline";
import type { CadEntity, Vec2 } from "./types";

const CIRCLE_SEGS = 64;

/** Closed profile as ring of world points (not closed-duplicate). */
export function entityToProfile(e: CadEntity): Vec2[] | null {
  if (e.type === "rect") {
    const x0 = Math.min(e.origin.x, e.origin.x + e.width);
    const y0 = Math.min(e.origin.y, e.origin.y + e.height);
    const x1 = Math.max(e.origin.x, e.origin.x + e.width);
    const y1 = Math.max(e.origin.y, e.origin.y + e.height);
    return [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ];
  }
  if (e.type === "circle") {
    const pts: Vec2[] = [];
    for (let i = 0; i < CIRCLE_SEGS; i++) {
      const a = (i / CIRCLE_SEGS) * Math.PI * 2;
      pts.push({
        x: e.center.x + Math.cos(a) * e.radius,
        y: e.center.y + Math.sin(a) * e.radius,
      });
    }
    return pts;
  }
  if (e.type === "ellipse") {
    return sampleEllipse(e.center, e.radiusX, e.radiusY, CIRCLE_SEGS);
  }
  if (e.type === "pill") {
    return samplePill(e.origin, e.width, e.height, 16);
  }
  if (e.type === "polyline" && e.closed && e.vertices.length >= 3) {
    const samples = samplePolylineVertices(e.vertices, true, CIRCLE_SEGS / 2);
    return samples.length >= 3 ? samples : null;
  }
  return null;
}

/** Open or closed path samples for drawing / open solids (arcs). */
export function entityToPath(e: CadEntity): Vec2[] | null {
  if (e.type === "line") {
    return [e.start, e.end];
  }
  if (e.type === "dimension") {
    return [e.from, e.to];
  }
  if (e.type === "polyline" && e.vertices.length >= 2) {
    return samplePolylineVertices(e.vertices, e.closed, CIRCLE_SEGS / 2);
  }
  if (e.type === "spline" && e.controlPoints.length >= 2) {
    return sampleCatmullRom(e.controlPoints, 16, !!e.closed);
  }
  if (e.type === "arc") {
    return sampleArc(
      e.center,
      e.radius,
      e.startAngle,
      e.endAngle,
      e.ccw,
      Math.max(24, Math.round(CIRCLE_SEGS * 0.75)),
    );
  }
  return entityToProfile(e);
}

export function profileToFlat(ring: Vec2[]): number[] {
  const out: number[] = [];
  for (const p of ring) {
    out.push(p.x, p.y);
  }
  return out;
}

export function flatToProfile(flat: number[]): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    pts.push({ x: flat[i]!, y: flat[i + 1]! });
  }
  return pts;
}
