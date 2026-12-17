import { samplePill } from "../domain/ellipsePill";
import type { CadDocument, SnapKind, SnapResult, Vec2 } from "../domain/types";
import { visibleEntities } from "../domain/document";

const GRID_MM = 5;

/** Priority: lower number wins when distances are close. */
const KIND_PRIORITY: Record<SnapKind, number> = {
  endpoint: 0,
  midpoint: 1,
  center: 2,
  perpendicular: 3,
  nearest: 4,
  grid: 5,
};

function dist(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function mid(a: Vec2, b: Vec2): Vec2 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Closest point on segment a→b to p. */
function closestOnSegment(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return { ...a };
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: a.x + t * dx, y: a.y + t * dy };
}

/**
 * Foot of perpendicular from `from` to infinite line through a→b,
 * clamped to the segment. Returns null if segment is degenerate.
 */
function perpendicularFoot(from: Vec2, a: Vec2, b: Vec2): Vec2 | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-12) return null;
  const t = ((from.x - a.x) * dx + (from.y - a.y) * dy) / len2;
  if (t < -0.02 || t > 1.02) return null;
  const clamped = Math.max(0, Math.min(1, t));
  return { x: a.x + clamped * dx, y: a.y + clamped * dy };
}

function segmentsOf(doc: CadDocument): { a: Vec2; b: Vec2; id: string }[] {
  const out: { a: Vec2; b: Vec2; id: string }[] = [];
  for (const e of visibleEntities(doc)) {
    if (e.type === "line") {
      out.push({ a: e.start, b: e.end, id: e.id });
    } else if (e.type === "rect") {
      const p0 = e.origin;
      const p1 = { x: e.origin.x + e.width, y: e.origin.y };
      const p2 = { x: e.origin.x + e.width, y: e.origin.y + e.height };
      const p3 = { x: e.origin.x, y: e.origin.y + e.height };
      out.push(
        { a: p0, b: p1, id: e.id },
        { a: p1, b: p2, id: e.id },
        { a: p2, b: p3, id: e.id },
        { a: p3, b: p0, id: e.id },
      );
    } else if (e.type === "dimension") {
      out.push({ a: e.from, b: e.to, id: e.id });
    } else if (e.type === "polyline") {
      const verts = e.vertices;
      const n = e.closed ? verts.length : verts.length - 1;
      for (let i = 0; i < n; i++) {
        out.push({
          a: verts[i]!,
          b: verts[(i + 1) % verts.length]!,
          id: e.id,
        });
      }
    }
  }
  return out;
}

export function snapPoint(
  world: Vec2,
  doc: CadDocument,
  scale: number,
  opts: {
    grid: boolean;
    ortho: boolean;
    objectSnap?: boolean;
    from?: Vec2;
    /** Skip object snaps on these entities (the one being dragged). */
    ignoreIds?: readonly string[];
  },
): SnapResult {
  const objectSnap = opts.objectSnap !== false;
  const threshold = 10 / scale; // 10px in world mm
  let best: SnapResult | null = null;
  let bestScore = Infinity;

  const consider = (
    point: Vec2,
    kind: SnapKind,
    entityId?: string,
  ) => {
    const d = dist(world, point);
    if (d > threshold) return;
    // Prefer higher-priority kinds when within ~2px
    const score = d + KIND_PRIORITY[kind] * (2 / scale);
    if (score < bestScore) {
      bestScore = score;
      best = { point, kind, entityId };
    }
  };

  const ignore = opts.ignoreIds ? new Set(opts.ignoreIds) : null;

  if (objectSnap) {
    for (const e of visibleEntities(doc)) {
      if (ignore?.has(e.id)) continue;
      if (e.type === "line") {
        consider(e.start, "endpoint", e.id);
        consider(e.end, "endpoint", e.id);
        consider(mid(e.start, e.end), "midpoint", e.id);
        consider(closestOnSegment(world, e.start, e.end), "nearest", e.id);
      } else if (e.type === "rect") {
        const p0 = e.origin;
        const p1 = { x: e.origin.x + e.width, y: e.origin.y };
        const p2 = { x: e.origin.x + e.width, y: e.origin.y + e.height };
        const p3 = { x: e.origin.x, y: e.origin.y + e.height };
        for (const p of [p0, p1, p2, p3]) consider(p, "endpoint", e.id);
        consider(mid(p0, p1), "midpoint", e.id);
        consider(mid(p1, p2), "midpoint", e.id);
        consider(mid(p2, p3), "midpoint", e.id);
        consider(mid(p3, p0), "midpoint", e.id);
        for (const [a, b] of [
          [p0, p1],
          [p1, p2],
          [p2, p3],
          [p3, p0],
        ] as const) {
          consider(closestOnSegment(world, a, b), "nearest", e.id);
        }
      } else if (e.type === "circle") {
        consider(e.center, "center", e.id);
        const d = dist(world, e.center);
        if (d > 1e-9) {
          const r = e.radius;
          consider(
            {
              x: e.center.x + ((world.x - e.center.x) / d) * r,
              y: e.center.y + ((world.y - e.center.y) / d) * r,
            },
            "nearest",
            e.id,
          );
        }
      } else if (e.type === "ellipse") {
        consider(e.center, "center", e.id);
        const ang = Math.atan2(
          (world.y - e.center.y) / Math.max(Math.abs(e.radiusY), 1e-9),
          (world.x - e.center.x) / Math.max(Math.abs(e.radiusX), 1e-9),
        );
        consider(
          {
            x: e.center.x + Math.cos(ang) * e.radiusX,
            y: e.center.y + Math.sin(ang) * e.radiusY,
          },
          "nearest",
          e.id,
        );
      } else if (e.type === "pill") {
        consider(e.origin, "endpoint", e.id);
        const ring = samplePill(e.origin, e.width, e.height, 12);
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i]!;
          const b = ring[(i + 1) % ring.length]!;
          consider(closestOnSegment(world, a, b), "nearest", e.id);
        }
      } else if (e.type === "dimension") {
        consider(e.from, "endpoint", e.id);
        consider(e.to, "endpoint", e.id);
      } else if (e.type === "polyline") {
        for (const v of e.vertices) consider(v, "endpoint", e.id);
        const verts = e.vertices;
        const n = e.closed ? verts.length : verts.length - 1;
        for (let i = 0; i < n; i++) {
          const a = verts[i]!;
          const b = verts[(i + 1) % verts.length]!;
          consider(mid(a, b), "midpoint", e.id);
          consider(closestOnSegment(world, a, b), "nearest", e.id);
        }
      } else if (e.type === "arc") {
        consider(e.center, "center", e.id);
        const a = {
          x: e.center.x + Math.cos(e.startAngle) * e.radius,
          y: e.center.y + Math.sin(e.startAngle) * e.radius,
        };
        const b = {
          x: e.center.x + Math.cos(e.endAngle) * e.radius,
          y: e.center.y + Math.sin(e.endAngle) * e.radius,
        };
        consider(a, "endpoint", e.id);
        consider(b, "endpoint", e.id);
        const d = dist(world, e.center);
        if (d > 1e-9) {
          consider(
            {
              x: e.center.x + ((world.x - e.center.x) / d) * e.radius,
              y: e.center.y + ((world.y - e.center.y) / d) * e.radius,
            },
            "nearest",
            e.id,
          );
        }
      }
    }

    if (opts.from) {
      for (const seg of segmentsOf(doc)) {
        if (ignore?.has(seg.id)) continue;
        const foot = perpendicularFoot(opts.from, seg.a, seg.b);
        if (foot) consider(foot, "perpendicular", seg.id);
      }
    }
  }

  if (best) return best;

  let point = { ...world };
  if (opts.ortho && opts.from) {
    const dx = Math.abs(world.x - opts.from.x);
    const dy = Math.abs(world.y - opts.from.y);
    if (dx > dy) point = { x: world.x, y: opts.from.y };
    else point = { x: opts.from.x, y: world.y };
  }

  if (opts.grid) {
    point = {
      x: Math.round(point.x / GRID_MM) * GRID_MM,
      y: Math.round(point.y / GRID_MM) * GRID_MM,
    };
    return { point, kind: "grid" };
  }

  return { point, kind: "grid" };
}

export const GRID_SIZE_MM = GRID_MM;

export function snapKindLabel(kind: SnapKind): string {
  switch (kind) {
    case "endpoint":
      return "END";
    case "midpoint":
      return "MID";
    case "center":
      return "CEN";
    case "nearest":
      return "NEA";
    case "perpendicular":
      return "PER";
    case "grid":
      return "GRID";
  }
}
