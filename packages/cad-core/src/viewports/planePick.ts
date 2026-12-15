import type { Vec3 } from "../domain/sketchPlanes";

/** Screen-pixel snap radius for 3-point plane picks (edge ends / vertices). */
export const PLANE_PICK_PX = 12;

export type ScreenCandidate = {
  point: Vec3;
  sx: number;
  sy: number;
};

/** Nearest candidate within `maxPx` of the click, else null. */
export function nearestPointWithinPx(
  clickX: number,
  clickY: number,
  candidates: ScreenCandidate[],
  maxPx = PLANE_PICK_PX,
): Vec3 | null {
  let best: { point: Vec3; dist: number } | null = null;
  for (const c of candidates) {
    const dist = Math.hypot(c.sx - clickX, c.sy - clickY);
    if (dist <= maxPx && (!best || dist < best.dist)) {
      best = { point: c.point, dist };
    }
  }
  return best?.point ?? null;
}

/** First and last samples of an edge polyline (B-rep vertices / ends). */
export function edgeEndpoints(points: Float32Array): Vec3[] {
  if (points.length < 6) return [];
  const a = { x: points[0]!, y: points[1]!, z: points[2]! };
  const b = {
    x: points[points.length - 3]!,
    y: points[points.length - 2]!,
    z: points[points.length - 1]!,
  };
  if (
    Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-9
  ) {
    return [a];
  }
  return [a, b];
}

export function uniquePoints(points: Vec3[], eps = 1e-6): Vec3[] {
  const out: Vec3[] = [];
  for (const p of points) {
    if (
      out.some(
        (q) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < eps,
      )
    ) {
      continue;
    }
    out.push(p);
  }
  return out;
}

/** One click in a 3-point plane pick. `point` is null until a snap/surface lands. */
export type PlanePickSlot = {
  id: number;
  point: Vec3 | null;
};

/**
 * Source of truth for Plane-from-3-points. Slots are reserved synchronously
 * so overlapping async edge queries cannot drop earlier clicks.
 */
export type PlanePickSession = {
  slots: PlanePickSlot[];
  nextId: number;
  /** Snap queries still in flight (one per reserved slot). */
  inflight: number;
};

export function createPlanePickSession(): PlanePickSession {
  return { slots: [], nextId: 0, inflight: 0 };
}

export function resolvedPlanePickPoints(session: PlanePickSession): Vec3[] {
  return session.slots
    .filter((s): s is PlanePickSlot & { point: Vec3 } => s.point != null)
    .map((s) => s.point);
}

/** Reserve a slot before any await. Returns null once three clicks are in. */
export function reservePlanePickSlot(session: PlanePickSession): number | null {
  if (session.slots.length >= 3) return null;
  const id = session.nextId++;
  session.slots.push({ id, point: null });
  session.inflight += 1;
  return id;
}

/** Write a provisional point (surface hit) without completing the snap. */
export function setPlanePickSlot(
  session: PlanePickSession,
  id: number,
  point: Vec3,
): Vec3[] {
  const slot = session.slots.find((s) => s.id === id);
  if (slot) slot.point = point;
  return resolvedPlanePickPoints(session);
}

/**
 * Finish one queued snap. `point === null` drops that click.
 * `complete` is true only when three points are filled and no snap is in flight.
 */
export function resolvePlanePickSnap(
  session: PlanePickSession,
  id: number,
  point: Vec3 | null,
): { points: Vec3[]; complete: boolean } {
  session.inflight = Math.max(0, session.inflight - 1);
  const i = session.slots.findIndex((s) => s.id === id);
  if (point == null) {
    if (i >= 0) session.slots.splice(i, 1);
  } else if (i >= 0) {
    session.slots[i]!.point = point;
  }
  const points = resolvedPlanePickPoints(session);
  const holes = session.slots.some((s) => s.point == null);
  return {
    points,
    complete: session.inflight === 0 && !holes && points.length >= 3,
  };
}
