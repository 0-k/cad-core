import type { EllipseEntity, PillEntity, Vec2 } from "./types";

/** Sample axis-aligned ellipse outline (closed). */
export function sampleEllipse(
  center: Vec2,
  radiusX: number,
  radiusY: number,
  segments = 48,
): Vec2[] {
  const rx = Math.abs(radiusX);
  const ry = Math.abs(radiusY);
  const pts: Vec2[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push({
      x: center.x + Math.cos(a) * rx,
      y: center.y + Math.sin(a) * ry,
    });
  }
  return pts;
}

/** End-cap radius for a pill (half the short side). */
export function pillRadius(width: number, height: number): number {
  return Math.min(Math.abs(width), Math.abs(height)) / 2;
}

/** Sample stadium / pill outline (closed). */
export function samplePill(
  origin: Vec2,
  width: number,
  height: number,
  segmentsPerCap = 16,
): Vec2[] {
  const x0 = Math.min(origin.x, origin.x + width);
  const y0 = Math.min(origin.y, origin.y + height);
  const w = Math.abs(width);
  const h = Math.abs(height);
  const r = pillRadius(w, h);
  if (r < 1e-9) {
    return [
      { x: x0, y: y0 },
      { x: x0 + w, y: y0 },
      { x: x0 + w, y: y0 + h },
      { x: x0, y: y0 + h },
    ];
  }

  const pts: Vec2[] = [];
  if (w >= h) {
    // Horizontal stadium: caps on left/right
    const cy = y0 + h / 2;
    const leftCx = x0 + r;
    const rightCx = x0 + w - r;
    for (let i = 0; i <= segmentsPerCap; i++) {
      const a = Math.PI / 2 + (i / segmentsPerCap) * Math.PI;
      pts.push({
        x: leftCx + Math.cos(a) * r,
        y: cy + Math.sin(a) * r,
      });
    }
    for (let i = 0; i <= segmentsPerCap; i++) {
      const a = -Math.PI / 2 + (i / segmentsPerCap) * Math.PI;
      pts.push({
        x: rightCx + Math.cos(a) * r,
        y: cy + Math.sin(a) * r,
      });
    }
  } else {
    // Vertical stadium: caps on top/bottom
    const cx = x0 + w / 2;
    const bottomCy = y0 + r;
    const topCy = y0 + h - r;
    for (let i = 0; i <= segmentsPerCap; i++) {
      const a = Math.PI + (i / segmentsPerCap) * Math.PI;
      pts.push({
        x: cx + Math.cos(a) * r,
        y: bottomCy + Math.sin(a) * r,
      });
    }
    for (let i = 0; i <= segmentsPerCap; i++) {
      const a = (i / segmentsPerCap) * Math.PI;
      pts.push({
        x: cx + Math.cos(a) * r,
        y: topCy + Math.sin(a) * r,
      });
    }
  }
  return pts;
}

export function ellipseBounds(e: EllipseEntity): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  return {
    minX: e.center.x - Math.abs(e.radiusX),
    minY: e.center.y - Math.abs(e.radiusY),
    maxX: e.center.x + Math.abs(e.radiusX),
    maxY: e.center.y + Math.abs(e.radiusY),
  };
}

export function pillBounds(e: PillEntity): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  const x0 = Math.min(e.origin.x, e.origin.x + e.width);
  const y0 = Math.min(e.origin.y, e.origin.y + e.height);
  return {
    minX: x0,
    minY: y0,
    maxX: x0 + Math.abs(e.width),
    maxY: y0 + Math.abs(e.height),
  };
}

export function distPointToEllipse(
  p: Vec2,
  center: Vec2,
  radiusX: number,
  radiusY: number,
): number {
  const rx = Math.max(Math.abs(radiusX), 1e-9);
  const ry = Math.max(Math.abs(radiusY), 1e-9);
  const dx = p.x - center.x;
  const dy = p.y - center.y;
  const n = Math.hypot(dx / rx, dy / ry);
  if (n < 1e-12) return Math.min(rx, ry);
  const sx = center.x + (dx / n) * (rx / rx) * rx; // on ellipse approx via radial
  // Better: point on ellipse in direction of p
  const ang = Math.atan2(dy / ry, dx / rx);
  const ex = center.x + Math.cos(ang) * rx;
  const ey = center.y + Math.sin(ang) * ry;
  void sx;
  return Math.hypot(p.x - ex, p.y - ey);
}

export function distPointToPill(p: Vec2, e: PillEntity): number {
  const pts = samplePill(e.origin, e.width, e.height, 20);
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t =
      len2 < 1e-18
        ? 0
        : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
    const qx = a.x + t * dx;
    const qy = a.y + t * dy;
    best = Math.min(best, Math.hypot(p.x - qx, p.y - qy));
  }
  return best;
}
