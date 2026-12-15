import type { Vec2 } from "../domain/types";
import { flatToProfile, profileToFlat } from "../domain/profiles";
import type { BooleanRingsResult } from "./booleanFallback";

function signedArea(pts: Vec2[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % pts.length]!;
    a += p.x * q.y - q.x * p.y;
  }
  return a * 0.5;
}

/** Miter offset of a closed ring. Positive = expand. */
export function offsetPolygonTs(
  flat: number[],
  distance: number,
): BooleanRingsResult {
  if (!Number.isFinite(distance) || Math.abs(distance) < 1e-15) {
    return { rings: [] };
  }
  let pts = flatToProfile(flat);
  if (pts.length >= 2) {
    const a = pts[0]!;
    const b = pts[pts.length - 1]!;
    if (a.x === b.x && a.y === b.y) pts = pts.slice(0, -1);
  }
  if (pts.length < 3) return { rings: [] };

  if (signedArea(pts) < 0) pts = [...pts].reverse();

  const n = pts.length;
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n]!;
    const p1 = pts[i]!;
    const p2 = pts[(i + 1) % n]!;
    const e0x = p1.x - p0.x;
    const e0y = p1.y - p0.y;
    const e1x = p2.x - p1.x;
    const e1y = p2.y - p1.y;
    const l0 = Math.hypot(e0x, e0y);
    const l1 = Math.hypot(e1x, e1y);
    if (l0 < 1e-12 || l1 < 1e-12) continue;
    // Right normals (outward for CCW)
    const n0x = e0y / l0;
    const n0y = -e0x / l0;
    const n1x = e1y / l1;
    const n1y = -e1x / l1;
    let bx = n0x + n1x;
    let by = n0y + n1y;
    const bl = Math.hypot(bx, by);
    if (bl < 1e-12) {
      out.push({ x: p1.x + n0x * distance, y: p1.y + n0y * distance });
      continue;
    }
    bx /= bl;
    by /= bl;
    const cos = bx * n0x + by * n0y;
    let miter = Math.abs(cos) > 0.05 ? distance / cos : distance;
    const maxMiter = Math.abs(distance) * 8;
    if (Math.abs(miter) > maxMiter) miter = Math.sign(miter) * maxMiter;
    out.push({ x: p1.x + bx * miter, y: p1.y + by * miter });
  }
  if (out.length < 3) return { rings: [] };
  return { rings: [profileToFlat(out)] };
}
