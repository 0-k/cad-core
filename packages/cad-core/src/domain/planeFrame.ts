/**
 * Orthonormal right-handed sketch frames (custom planes).
 * Standard top/front/side bases stay in sketchPlanes.ts and must not change.
 */
import { planeBasis, type Vec3 } from "./sketchPlanes";

export type { Vec3 };

export type PlaneFrame = {
  origin: Vec3;
  u: Vec3;
  v: Vec3;
  n: Vec3;
};

export type FrameResult =
  | { ok: true; frame: PlaneFrame }
  | { ok: false; error: string };

const LEN_EPS = 1e-9;
const COLINEAR_EPS = 1e-6;

export function vecLen(a: Vec3): number {
  return Math.hypot(a.x, a.y, a.z);
}

export function vecDot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function vecCross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function vecSub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function vecAdd(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function vecScale(a: Vec3, s: number): Vec3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

export function vecNorm(a: Vec3): Vec3 | null {
  const len = vecLen(a);
  if (len < LEN_EPS) return null;
  return { x: a.x / len, y: a.y / len, z: a.z / len };
}

function isVec3(v: unknown): v is Vec3 {
  if (!v || typeof v !== "object") return false;
  const o = v as Vec3;
  return (
    Number.isFinite(o.x) && Number.isFinite(o.y) && Number.isFinite(o.z)
  );
}

function projectOntoPlane(a: Vec3, n: Vec3): Vec3 {
  return vecSub(a, vecScale(n, vecDot(a, n)));
}

function anyPerp(n: Vec3): Vec3 | null {
  const axis =
    Math.abs(n.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 };
  return vecNorm(vecCross(n, axis));
}

/** Origin at p1, u = p2−p1, n = u × (p3−p1), v = n × u. */
export function frameFromThreePoints(
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
): FrameResult {
  const d12 = vecSub(p2, p1);
  const d13 = vecSub(p3, p1);
  const u = vecNorm(d12);
  if (!u) {
    return {
      ok: false,
      error: "Points 1 and 2 are too close — pick distinct points",
    };
  }
  if (vecLen(d13) < 1e-6) {
    return {
      ok: false,
      error: "Points 1 and 3 are too close — pick distinct points",
    };
  }
  const nRaw = vecCross(u, d13);
  const nLen = vecLen(nRaw);
  if (nLen < COLINEAR_EPS) {
    return {
      ok: false,
      error: "Points are collinear — pick a third point off the line",
    };
  }
  const n = { x: nRaw.x / nLen, y: nRaw.y / nLen, z: nRaw.z / nLen };
  const v = vecCross(n, u);
  return { ok: true, frame: { origin: { ...p1 }, u, v, n } };
}

/**
 * Face sketch frame: origin at the UV lower-left corner, n along the
 * outward hint (mesh / pick normal), u along `uHint` (longest edge) or
 * the OCCT x-direction. Always right-handed.
 */
export function frameFromFace(
  frameFromOcct: PlaneFrame,
  outwardNormalHint: Vec3,
  uvOriginCorner: Vec3,
  uHint?: Vec3,
): FrameResult {
  let n = vecNorm(frameFromOcct.n);
  if (!n) return { ok: false, error: "Face frame has a zero normal" };
  const hint = vecNorm(outwardNormalHint);
  if (hint && vecDot(n, hint) < 0) n = vecScale(n, -1);

  let u: Vec3 | null = null;
  if (uHint) {
    u = vecNorm(projectOntoPlane(uHint, n));
  }
  if (!u) u = vecNorm(projectOntoPlane(frameFromOcct.u, n));
  if (!u) u = anyPerp(n);
  if (!u) return { ok: false, error: "Could not build a face U axis" };

  const v = vecCross(n, u);
  return {
    ok: true,
    frame: { origin: { ...uvOriginCorner }, u, v, n },
  };
}

export function isValidFrame(f: unknown): f is PlaneFrame {
  if (!f || typeof f !== "object") return false;
  const fr = f as PlaneFrame;
  if (
    !isVec3(fr.origin) ||
    !isVec3(fr.u) ||
    !isVec3(fr.v) ||
    !isVec3(fr.n)
  ) {
    return false;
  }
  if (
    Math.abs(vecLen(fr.u) - 1) > 1e-3 ||
    Math.abs(vecLen(fr.v) - 1) > 1e-3 ||
    Math.abs(vecLen(fr.n) - 1) > 1e-3
  ) {
    return false;
  }
  // Right-handed: u × v ≈ n (never mirrored).
  const cr = vecCross(fr.u, fr.v);
  if (vecDot(cr, fr.n) < 0.99) return false;
  return true;
}

/** 3×4 row-major: maps local Top (x,y,z) → world (u,v,n) + origin. */
export function frameToMatrix(frame: PlaneFrame): number[] {
  const f = roundFrame(frame);
  return [
    f.u.x,
    f.v.x,
    f.n.x,
    f.origin.x,
    f.u.y,
    f.v.y,
    f.n.y,
    f.origin.y,
    f.u.z,
    f.v.z,
    f.n.z,
    f.origin.z,
  ];
}

export function frameToWorld(
  frame: PlaneFrame,
  u: number,
  v: number,
  offset = 0,
): Vec3 {
  return {
    x:
      frame.origin.x +
      frame.u.x * u +
      frame.v.x * v +
      frame.n.x * offset,
    y:
      frame.origin.y +
      frame.u.y * u +
      frame.v.y * v +
      frame.n.y * offset,
    z:
      frame.origin.z +
      frame.u.z * u +
      frame.v.z * v +
      frame.n.z * offset,
  };
}

export function roundFrame(frame: PlaneFrame, scale = 1e6): PlaneFrame {
  const r = (n: number) => Math.round(n * scale) / scale;
  const rv = (v: Vec3): Vec3 => ({ x: r(v.x), y: r(v.y), z: r(v.z) });
  return {
    origin: rv(frame.origin),
    u: rv(frame.u),
    v: rv(frame.v),
    n: rv(frame.n),
  };
}

export function frameHashKey(frame: PlaneFrame): string {
  const f = roundFrame(frame);
  const p = (v: Vec3) => `${v.x},${v.y},${v.z}`;
  return `${p(f.origin)}|${p(f.u)}|${p(f.v)}|${p(f.n)}`;
}

export function offsetFrame(frame: PlaneFrame, alongN: number): PlaneFrame {
  if (Math.abs(alongN) < LEN_EPS) return frame;
  return {
    ...frame,
    origin: vecAdd(frame.origin, vecScale(frame.n, alongN)),
  };
}

/** Principal-plane frame (origin = offset along n). Additive; bases unchanged. */
export function principalPlaneFrame(
  plane: import("./types").SketchPlaneId | undefined,
  offsetAlongNormal = 0,
): PlaneFrame {
  const b = planeBasis(plane);
  return {
    origin: {
      x: b.n.x * offsetAlongNormal,
      y: b.n.y * offsetAlongNormal,
      z: b.n.z * offsetAlongNormal,
    },
    u: b.u,
    v: b.v,
    n: b.n,
  };
}

export function uvOriginFromBounds(
  occt: PlaneFrame,
  uv: { uMin: number; uMax: number; vMin: number; vMax: number },
): Vec3 {
  return frameToWorld(occt, uv.uMin, uv.vMin, 0);
}

/**
 * Longest nearly-straight edge direction that lies on the face plane.
 * Used as the sketch U axis when Sketch-on-face can determine it.
 */
export function longestStraightEdgeDir(
  polylines: Array<{ points: Float32Array }>,
  planeOrigin: Vec3,
  planeN: Vec3,
): Vec3 | null {
  let best: { dir: Vec3; len: number } | null = null;
  const planarEps = 0.08;
  for (const pl of polylines) {
    const pts = pl.points;
    if (pts.length < 6) continue;
    const p0 = { x: pts[0]!, y: pts[1]!, z: pts[2]! };
    const p1 = {
      x: pts[pts.length - 3]!,
      y: pts[pts.length - 2]!,
      z: pts[pts.length - 1]!,
    };
    if (Math.abs(vecDot(vecSub(p0, planeOrigin), planeN)) > planarEps) {
      continue;
    }
    if (Math.abs(vecDot(vecSub(p1, planeOrigin), planeN)) > planarEps) {
      continue;
    }
    const d = vecSub(p1, p0);
    const len = vecLen(d);
    if (len < 1e-3) continue;
    const dir = vecScale(d, 1 / len);
    let straight = true;
    for (let i = 3; i < pts.length - 3; i += 3) {
      const p = { x: pts[i]!, y: pts[i + 1]!, z: pts[i + 2]! };
      if (vecLen(vecCross(dir, vecSub(p, p0))) > 0.2) {
        straight = false;
        break;
      }
    }
    if (!straight) continue;
    if (!best || len > best.len) best = { dir, len };
  }
  return best?.dir ?? null;
}

/** Remap a mesh built in Top-local coords (x,y,z) = (u,v,n) onto a frame. */
export function remapTopMeshToFrame(
  positions: Float32Array,
  frame: PlaneFrame,
): Float32Array {
  const out = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i += 3) {
    const w = frameToWorld(
      frame,
      positions[i]!,
      positions[i + 1]!,
      positions[i + 2]!,
    );
    out[i] = w.x;
    out[i + 1] = w.y;
    out[i + 2] = w.z;
  }
  return out;
}
