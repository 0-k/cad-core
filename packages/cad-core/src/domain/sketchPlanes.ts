import type { SketchPlaneId } from "./types";

export type { SketchPlaneId };

export type Vec3 = { x: number; y: number; z: number };

export type PlaneBasis = {
  /** Sketch U → world */
  u: Vec3;
  /** Sketch V → world */
  v: Vec3;
  /** Extrude / offset normal → world */
  n: Vec3;
};

const BASIS: Record<SketchPlaneId, PlaneBasis> = {
  /** UV = XY, normal +Z (current default). */
  top: {
    u: { x: 1, y: 0, z: 0 },
    v: { x: 0, y: 1, z: 0 },
    n: { x: 0, y: 0, z: 1 },
  },
  /** UV = XZ, normal +Y (looking toward −Y). */
  front: {
    u: { x: 1, y: 0, z: 0 },
    v: { x: 0, y: 0, z: 1 },
    n: { x: 0, y: 1, z: 0 },
  },
  /** UV = YZ, normal +X. */
  side: {
    u: { x: 0, y: 1, z: 0 },
    v: { x: 0, y: 0, z: 1 },
    n: { x: 1, y: 0, z: 0 },
  },
};

export function normalizeSketchPlane(
  plane: SketchPlaneId | string | undefined,
): SketchPlaneId {
  if (plane === "front" || plane === "side" || plane === "top") return plane;
  return "top";
}

export function planeBasis(plane: SketchPlaneId | undefined): PlaneBasis {
  return BASIS[normalizeSketchPlane(plane)];
}

export function planeNormal(plane: SketchPlaneId | undefined): Vec3 {
  return planeBasis(plane).n;
}

/** Map sketch UV + offset along normal → world XYZ (mm). */
export function sketchToWorld(
  plane: SketchPlaneId | undefined,
  u: number,
  v: number,
  offsetAlongNormal = 0,
): Vec3 {
  const b = planeBasis(plane);
  return {
    x: b.u.x * u + b.v.x * v + b.n.x * offsetAlongNormal,
    y: b.u.y * u + b.v.y * v + b.n.y * offsetAlongNormal,
    z: b.u.z * u + b.v.z * v + b.n.z * offsetAlongNormal,
  };
}

/** Direction in the sketch plane (no normal component). */
export function sketchDirToWorld(
  plane: SketchPlaneId | undefined,
  du: number,
  dv: number,
): Vec3 {
  const b = planeBasis(plane);
  return {
    x: b.u.x * du + b.v.x * dv,
    y: b.u.y * du + b.v.y * dv,
    z: b.u.z * du + b.v.z * dv,
  };
}

export function sketchPlaneLabel(plane: SketchPlaneId | undefined): string {
  const p = normalizeSketchPlane(plane);
  if (p === "front") return "Front";
  if (p === "side") return "Side";
  return "Top";
}

/**
 * Remap a mesh built in Top-local coords (XY + Z height) onto another plane.
 * Treats each vertex (x,y,z) as (u,v,n).
 */
export function remapTopMeshToPlane(
  positions: Float32Array,
  plane: SketchPlaneId | undefined,
): Float32Array {
  const p = normalizeSketchPlane(plane);
  if (p === "top") return positions;
  const out = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i += 3) {
    const w = sketchToWorld(p, positions[i]!, positions[i + 1]!, positions[i + 2]!);
    out[i] = w.x;
    out[i + 1] = w.y;
    out[i + 2] = w.z;
  }
  return out;
}
