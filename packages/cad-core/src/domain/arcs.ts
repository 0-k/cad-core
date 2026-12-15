import type { Vec2 } from "./types";

export type Circle2 = { center: Vec2; radius: number };

/** Circle through three non-collinear points. */
export function circleFrom3Points(a: Vec2, b: Vec2, c: Vec2): Circle2 | null {
  const d =
    2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-12) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  const ux = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d;
  const uy = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d;
  const center = { x: ux, y: uy };
  const radius = Math.hypot(a.x - ux, a.y - uy);
  if (!Number.isFinite(radius) || radius < 1e-9) return null;
  return { center, radius };
}

export function angleOf(center: Vec2, p: Vec2): number {
  return Math.atan2(p.y - center.y, p.x - center.x);
}

/** Normalize angle into (-π, π]. */
export function normAngle(a: number): number {
  let x = a;
  while (x <= -Math.PI) x += Math.PI * 2;
  while (x > Math.PI) x -= Math.PI * 2;
  return x;
}

/**
 * Arc from start→end that passes through `mid` (CCW or CW chosen so mid is on arc).
 * Returns start/end angles in radians (sweep may cross ±π).
 */
export function arcAnglesThrough(
  center: Vec2,
  start: Vec2,
  mid: Vec2,
  end: Vec2,
): { startAngle: number; endAngle: number; ccw: boolean } {
  const a0 = angleOf(center, start);
  const a1 = angleOf(center, mid);
  const a2 = angleOf(center, end);

  const ccwSweep = (from: number, to: number) => {
    let d = to - from;
    while (d < 0) d += Math.PI * 2;
    while (d >= Math.PI * 2) d -= Math.PI * 2;
    return d;
  };

  const ccwToMid = ccwSweep(a0, a1);
  const ccwToEnd = ccwSweep(a0, a2);
  const ccw = ccwToMid <= ccwToEnd + 1e-9;
  return { startAngle: a0, endAngle: a2, ccw };
}

/** Sample arc into polyline vertices (excludes duplicate end if full). */
export function sampleArc(
  center: Vec2,
  radius: number,
  startAngle: number,
  endAngle: number,
  ccw: boolean,
  segments = 48,
): Vec2[] {
  let sweep = endAngle - startAngle;
  if (ccw) {
    while (sweep <= 0) sweep += Math.PI * 2;
  } else {
    while (sweep >= 0) sweep -= Math.PI * 2;
  }
  const n = Math.max(2, Math.ceil((Math.abs(sweep) / (Math.PI * 2)) * segments));
  const pts: Vec2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = startAngle + sweep * t;
    pts.push({
      x: center.x + Math.cos(a) * radius,
      y: center.y + Math.sin(a) * radius,
    });
  }
  return pts;
}

export function distPointToArc(
  point: Vec2,
  center: Vec2,
  radius: number,
  startAngle: number,
  endAngle: number,
  ccw: boolean,
): number {
  const ang = angleOf(center, point);
  const onArc = angleOnArc(ang, startAngle, endAngle, ccw);
  if (onArc) {
    return Math.abs(Math.hypot(point.x - center.x, point.y - center.y) - radius);
  }
  const a = {
    x: center.x + Math.cos(startAngle) * radius,
    y: center.y + Math.sin(startAngle) * radius,
  };
  const b = {
    x: center.x + Math.cos(endAngle) * radius,
    y: center.y + Math.sin(endAngle) * radius,
  };
  return Math.min(
    Math.hypot(point.x - a.x, point.y - a.y),
    Math.hypot(point.x - b.x, point.y - b.y),
  );
}

function angleOnArc(
  ang: number,
  start: number,
  end: number,
  ccw: boolean,
): boolean {
  const a = normAngle(ang - start);
  let sweep = end - start;
  if (ccw) {
    while (sweep <= 0) sweep += Math.PI * 2;
    const t = a < 0 ? a + Math.PI * 2 : a;
    return t >= -1e-9 && t <= sweep + 1e-9;
  }
  while (sweep >= 0) sweep -= Math.PI * 2;
  const t = a > 0 ? a - Math.PI * 2 : a;
  return t <= 1e-9 && t >= sweep - 1e-9;
}
