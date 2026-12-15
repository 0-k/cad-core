import type { Vec2 } from "./types";

/** Uniform Catmull-Rom sample through control points (open). */
export function sampleCatmullRom(
  points: Vec2[],
  segmentsPerSpan = 16,
  closed = false,
): Vec2[] {
  if (points.length < 2) return points.map((p) => ({ ...p }));
  if (points.length === 2) return [points[0]!, points[1]!];

  const pts = closed
    ? [
        points[points.length - 1]!,
        ...points,
        points[0]!,
        points[1]!,
      ]
    : [
        points[0]!,
        ...points,
        points[points.length - 1]!,
      ];

  const out: Vec2[] = [];
  const last = closed ? points.length : points.length - 1;
  for (let i = 0; i < last; i++) {
    const p0 = pts[i]!;
    const p1 = pts[i + 1]!;
    const p2 = pts[i + 2]!;
    const p3 = pts[i + 3]!;
    for (let s = 0; s < segmentsPerSpan; s++) {
      const t = s / segmentsPerSpan;
      out.push(catmull(p0, p1, p2, p3, t));
    }
  }
  out.push(closed ? { ...points[0]! } : { ...points[points.length - 1]! });
  return out;
}

function catmull(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}
