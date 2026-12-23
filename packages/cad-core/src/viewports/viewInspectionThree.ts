/**
 * Three.js helpers for non-destructive section slice + exploded view.
 * Materials and object positions only — never mutates geometry buffers.
 */

import * as THREE from "three";
import { parkedOriginalOf } from "./parkedMaterials";
import {
  sectionClipPlane,
  sectionIndicatorSize,
  type Box3,
  type ClipPlane,
  type SectionAxis,
} from "./sectionSlice";

const SLICE_FILL = 0x7aa2e3;
const SLICE_EDGE = 0x8eb6ff;

export function threePlaneFromClip(plane: ClipPlane): THREE.Plane {
  return new THREE.Plane(
    new THREE.Vector3(plane.normal.x, plane.normal.y, plane.normal.z),
    plane.constant,
  );
}

function setMaterialPlanes(
  mat: THREE.Material | THREE.Material[] | undefined,
  planes: THREE.Plane[],
): void {
  if (!mat) return;
  const list = Array.isArray(mat) ? mat : [mat];
  for (const m of list) {
    m.clippingPlanes = planes;
    m.clipShadows = planes.length > 0;
    m.needsUpdate = true;
  }
}

/** Apply (or clear) a world-space clipping plane on a mesh and its parked original. */
export function applyClippingToObject(
  obj: THREE.Object3D,
  plane: THREE.Plane | null,
): void {
  const planes = plane ? [plane] : [];
  obj.traverse((child) => {
    if (child.userData.skipSectionClip) return;
    const mesh = child as THREE.Mesh;
    if (!mesh.material) return;
    setMaterialPlanes(mesh.material, planes);
    if (mesh instanceof THREE.Mesh) {
      setMaterialPlanes(parkedOriginalOf(mesh), planes);
    }
  });
}

export function applyClippingToObjects(
  objects: readonly THREE.Object3D[],
  plane: THREE.Plane | null,
): void {
  for (const obj of objects) applyClippingToObject(obj, plane);
}

export function applyExplosionOffset(
  obj: THREE.Object3D,
  offset: { x: number; y: number; z: number } | undefined,
): void {
  if (!offset) {
    obj.position.set(0, 0, 0);
    return;
  }
  obj.position.set(offset.x, offset.y, offset.z);
}

export function clipPlaneFromBox(
  box: Box3,
  axis: SectionAxis,
  t: number,
  flipped: boolean,
): THREE.Plane {
  return threePlaneFromClip(sectionClipPlane(box, axis, t, flipped));
}

/** Semi-transparent slice rectangle + outline. Not clipped, not pickable. */
export function createSliceIndicator(
  box: Box3,
  axis: SectionAxis,
  t: number,
  _flipped: boolean,
): THREE.Group {
  const plane = sectionClipPlane(box, axis, t, _flipped);
  const size = sectionIndicatorSize(box, axis, 8);
  const group = new THREE.Group();
  group.name = "section-slice-indicator";
  group.userData.skipSectionClip = true;
  group.userData.isSectionSlice = true;

  const geo = new THREE.PlaneGeometry(size.width, size.height);
  const fill = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      color: SLICE_FILL,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      clippingPlanes: [],
    }),
  );
  fill.userData.skipSectionClip = true;
  fill.raycast = () => {};
  fill.renderOrder = 16;

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geo),
    new THREE.LineBasicMaterial({
      color: SLICE_EDGE,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
      clippingPlanes: [],
    }),
  );
  edges.userData.skipSectionClip = true;
  edges.raycast = () => {};
  edges.renderOrder = 17;

  group.add(fill);
  group.add(edges);
  group.position.set(plane.point.x, plane.point.y, plane.point.z);
  if (axis === "x") group.rotation.y = Math.PI / 2;
  else if (axis === "y") group.rotation.x = Math.PI / 2;
  return group;
}

export function disposeObjectTree(
  obj: THREE.Object3D | null,
  scene: THREE.Scene | null,
): void {
  if (!obj) return;
  scene?.remove(obj);
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material;
    if (!mat) return;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else if (mat instanceof THREE.Material) mat.dispose();
  });
}
