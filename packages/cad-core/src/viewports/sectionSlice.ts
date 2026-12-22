/**
 * Pure math for the 3D Section Slice clipping plane.
 * World-axis plane; never mutates B-Rep or mesh geometry.
 */

export type Vec3 = { x: number; y: number; z: number };

export type SectionAxis = "x" | "y" | "z";

export type Box3 = {
  min: Vec3;
  max: Vec3;
};

export type ClipPlane = {
  normal: Vec3;
  point: Vec3;
  /** THREE.Plane constant: −n·p */
  constant: number;
};

const EPS = 1e-12;

export function clamp01(t: number): number {
  if (!Number.isFinite(t)) return 0.5;
  return Math.min(1, Math.max(0, t));
}

export function unionBoxes(boxes: readonly Box3[]): Box3 | null {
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

export function boxCenter(box: Box3): Vec3 {
  return {
    x: (box.min.x + box.max.x) / 2,
    y: (box.min.y + box.max.y) / 2,
    z: (box.min.z + box.max.z) / 2,
  };
}

export function axisSpan(box: Box3, axis: SectionAxis): { min: number; max: number } {
  return { min: box.min[axis], max: box.max[axis] };
}

/** World-axis offset of the plane, lerped across the scene AABB. */
export function sectionOffset(box: Box3, axis: SectionAxis, t: number): number {
  const { min, max } = axisSpan(box, axis);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return 0;
  if (Math.abs(max - min) < EPS) return min;
  return min + (max - min) * clamp01(t);
}

export function sectionNormal(axis: SectionAxis, flipped: boolean): Vec3 {
  const s = flipped ? -1 : 1;
  if (axis === "x") return { x: s, y: 0, z: 0 };
  if (axis === "y") return { x: 0, y: s, z: 0 };
  return { x: 0, y: 0, z: s };
}

export function sectionPoint(box: Box3, axis: SectionAxis, offset: number): Vec3 {
  const c = boxCenter(box);
  return { ...c, [axis]: offset };
}

export function planeConstant(normal: Vec3, point: Vec3): number {
  return -(normal.x * point.x + normal.y * point.y + normal.z * point.z);
}

/**
 * Three.js discards the half-space the normal points toward
 * (`n·x + constant > 0`). The kept side is the opposite half-space.
 */
export function sectionClipPlane(
  box: Box3,
  axis: SectionAxis,
  t: number,
  flipped: boolean,
): ClipPlane {
  const offset = sectionOffset(box, axis, t);
  const normal = sectionNormal(axis, flipped);
  const point = sectionPoint(box, axis, offset);
  return {
    normal,
    point,
    constant: planeConstant(normal, point),
  };
}

export function distanceToPlane(plane: ClipPlane, p: Vec3): number {
  return (
    plane.normal.x * p.x +
    plane.normal.y * p.y +
    plane.normal.z * p.z +
    plane.constant
  );
}

/** True when Three.js would discard this world point. */
export function isClippedByPlane(plane: ClipPlane, p: Vec3, eps = 1e-9): boolean {
  return distanceToPlane(plane, p) > eps;
}

/**
 * Size of the slice-plane indicator in the two axes perpendicular to `axis`.
 * `width` is the first remaining axis in XYZ order, `height` the second.
 */
export function sectionIndicatorSize(
  box: Box3,
  axis: SectionAxis,
  minSize = 1,
): { width: number; height: number } {
  const sx = Math.max(box.max.x - box.min.x, minSize);
  const sy = Math.max(box.max.y - box.min.y, minSize);
  const sz = Math.max(box.max.z - box.min.z, minSize);
  if (axis === "x") return { width: sy, height: sz };
  if (axis === "y") return { width: sx, height: sz };
  return { width: sx, height: sy };
}

export const DEFAULT_SECTION_SLICE = {
  enabled: false,
  axis: "z" as SectionAxis,
  t: 0.5,
  flipped: false,
};

export type SectionSliceState = typeof DEFAULT_SECTION_SLICE;
