import type { PolylineVertex, Vec2 } from "./types";

/**
 * Sample a chord with AutoCAD-style bulge = tan(includedAngle/4).
 * Positive bulge = arc to the left of directed chord (CCW).
 * Returns points from a inclusive to b exclusive (caller adds final vertex).
 */
export function sampleBulgeSegment(
  a: Vec2,
  b: Vec2,
  bulge: number,
  segments = 24,
): Vec2[] {
  if (!Number.isFinite(bulge) || Math.abs(bulge) < 1e-12) {
    return [{ x: a.x, y: a.y }];
  }
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const chord = Math.hypot(dx, dy);
  if (chord < 1e-12) return [{ x: a.x, y: a.y }];

  const angle = 4 * Math.atan(bulge);
  const absAngle = Math.abs(angle);
  if (absAngle < 1e-12) {
    return [{ x: a.x, y: a.y }];
  }

  const radius = chord / (2 * Math.sin(absAngle / 2));
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const nx = -dy / chord;
  const ny = dx / chord;
  const h = Math.cos(absAngle / 2) * radius;
  const side = bulge >= 0 ? 1 : -1;
  const cx = mx + nx * h * side;
  const cy = my + ny * h * side;

  const startAng = Math.atan2(a.y - cy, a.x - cx);
  const n = Math.max(2, Math.ceil((absAngle / (Math.PI * 2)) * segments));
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const ang = startAng + angle * t;
    pts.push({
      x: cx + Math.cos(ang) * radius,
      y: cy + Math.sin(ang) * radius,
    });
  }
  return pts;
}

/** Flatten polyline vertices (with optional bulge) to sampled points. */
export function samplePolylineVertices(
  vertices: PolylineVertex[],
  closed: boolean,
  segmentsPerArc = 24,
): Vec2[] {
  if (vertices.length === 0) return [];
  if (vertices.length === 1) return [{ x: vertices[0]!.x, y: vertices[0]!.y }];

  const out: Vec2[] = [];
  const nSeg = closed ? vertices.length : vertices.length - 1;
  for (let i = 0; i < nSeg; i++) {
    const a = vertices[i]!;
    const b = vertices[(i + 1) % vertices.length]!;
    const samples = sampleBulgeSegment(a, b, a.bulge ?? 0, segmentsPerArc);
    for (const p of samples) out.push(p);
  }
  if (!closed) {
    const last = vertices[vertices.length - 1]!;
    out.push({ x: last.x, y: last.y });
  }
  return out;
}

/**
 * Bulge for segment start→end that passes through mid.
 * Returns 0 if collinear; null if mid coincides with endpoints.
 */
export function bulgeFromThreePoints(
  start: Vec2,
  mid: Vec2,
  end: Vec2,
): number | null {
  if (
    Math.hypot(mid.x - start.x, mid.y - start.y) < 1e-12 ||
    Math.hypot(mid.x - end.x, mid.y - end.y) < 1e-12
  ) {
    return null;
  }
  const d =
    2 *
    (start.x * (mid.y - end.y) +
      mid.x * (end.y - start.y) +
      end.x * (start.y - mid.y));
  if (Math.abs(d) < 1e-12) return 0;

  const a2 = start.x * start.x + start.y * start.y;
  const b2 = mid.x * mid.x + mid.y * mid.y;
  const c2 = end.x * end.x + end.y * end.y;
  const ux =
    (a2 * (mid.y - end.y) + b2 * (end.y - start.y) + c2 * (start.y - mid.y)) /
    d;
  const uy =
    (a2 * (end.x - mid.x) + b2 * (start.x - end.x) + c2 * (mid.x - start.x)) /
    d;

  const ang = (p: Vec2) => Math.atan2(p.y - uy, p.x - ux);
  const a0 = ang(start);
  const a1 = ang(mid);
  const a2ang = ang(end);

  const ccwSweep = (from: number, to: number) => {
    let s = to - from;
    while (s < 0) s += Math.PI * 2;
    while (s >= Math.PI * 2) s -= Math.PI * 2;
    return s;
  };

  const toMid = ccwSweep(a0, a1);
  const toEndCcw = ccwSweep(a0, a2ang);
  const ccw = toMid <= toEndCcw + 1e-9;
  const included = ccw ? toEndCcw : -ccwSweep(a2ang, a0);
  return Math.tan(included / 4);
}
