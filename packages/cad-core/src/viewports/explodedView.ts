/**
 * Pure math for non-destructive exploded-view offsets.
 * Offsets are visual only — never written back to model coordinates.
 */

export type Vec3 = { x: number; y: number; z: number };

export type BodyBox = {
  id: string;
  min: Vec3;
  max: Vec3;
};

const COINCIDENT = 1e-9;

export function clampPercent(percent: number): number {
  if (!Number.isFinite(percent)) return 0;
  return Math.min(100, Math.max(0, percent));
}

export function bodyCentroid(box: { min: Vec3; max: Vec3 }): Vec3 {
  return {
    x: (box.min.x + box.max.x) / 2,
    y: (box.min.y + box.max.y) / 2,
    z: (box.min.z + box.max.z) / 2,
  };
}

export function meanPoint(points: readonly Vec3[]): Vec3 {
  if (points.length === 0) return { x: 0, y: 0, z: 0 };
  let x = 0;
  let y = 0;
  let z = 0;
  for (const p of points) {
    x += p.x;
    y += p.y;
    z += p.z;
  }
  const n = points.length;
  return { x: x / n, y: y / n, z: z / n };
}

export function unionBox(boxes: readonly { min: Vec3; max: Vec3 }[]): {
  min: Vec3;
  max: Vec3;
} | null {
  if (boxes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (const b of boxes) {
    minX = Math.min(minX, b.min.x);
    minY = Math.min(minY, b.min.y);
    minZ = Math.min(minZ, b.min.z);
    maxX = Math.max(maxX, b.max.x);
    maxY = Math.max(maxY, b.max.y);
    maxZ = Math.max(maxZ, b.max.z);
  }
  if (!Number.isFinite(minX)) return null;
  return {
    min: { x: minX, y: minY, z: minZ },
    max: { x: maxX, y: maxY, z: maxZ },
  };
}

/** Half-diagonal of the assembly AABB (scene bounding radius). */
export function sceneBoundingRadius(
  boxes: readonly { min: Vec3; max: Vec3 }[],
  fallback = 1,
): number {
  const box = unionBox(boxes);
  if (!box) return fallback;
  const dx = box.max.x - box.min.x;
  const dy = box.max.y - box.min.y;
  const dz = box.max.z - box.min.z;
  const r = Math.hypot(dx, dy, dz) / 2;
  return r > COINCIDENT ? r : fallback;
}

function hypot3(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function scale(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

/**
 * Visual world-space offset for each body.
 *
 * Radial: from the assembly centroid toward the body centroid, scaled by
 * the scene bounding radius and explosion percentage.
 *
 * Coincident centroids (including a body sitting on the assembly centroid):
 * spread along +Z (vertical), signed by order among that coincident set.
 *
 * 0–1 bodies, or 0%: every offset is zero.
 */
export function explodedOffsets(
  bodies: readonly BodyBox[],
  percent: number,
): Record<string, Vec3> {
  const out: Record<string, Vec3> = {};
  const p = clampPercent(percent) / 100;
  if (bodies.length < 2 || p === 0) {
    for (const b of bodies) out[b.id] = { x: 0, y: 0, z: 0 };
    return out;
  }

  const centers = bodies.map((b) => bodyCentroid(b));
  const assembly = meanPoint(centers);
  const radius = sceneBoundingRadius(bodies);

  const coincident: number[] = [];
  const dirs: Array<Vec3 | null> = centers.map((c, i) => {
    const d = sub(c, assembly);
    const len = hypot3(d);
    if (len < COINCIDENT) {
      coincident.push(i);
      return null;
    }
    return scale(d, 1 / len);
  });

  const nC = coincident.length;
  if (nC === 1) {
    dirs[coincident[0]!] = { x: 0, y: 0, z: 1 };
  } else if (nC > 1) {
    const half = (nC - 1) / 2;
    const denom = Math.max(nC - 1, 1) / 2;
    for (let k = 0; k < nC; k++) {
      const u = (k - half) / denom;
      dirs[coincident[k]!] = { x: 0, y: 0, z: u };
    }
  }

  for (let i = 0; i < bodies.length; i++) {
    const dir = dirs[i];
    if (!dir) {
      out[bodies[i]!.id] = { x: 0, y: 0, z: 0 };
      continue;
    }
    const mag = hypot3(dir);
    if (mag < COINCIDENT) {
      out[bodies[i]!.id] = { x: 0, y: 0, z: 0 };
      continue;
    }
    out[bodies[i]!.id] = scale(dir, (radius * p) / mag);
  }
  return out;
}

export const DEFAULT_EXPLODED_VIEW = {
  enabled: false,
  percent: 0,
};

export type ExplodedViewState = typeof DEFAULT_EXPLODED_VIEW;
