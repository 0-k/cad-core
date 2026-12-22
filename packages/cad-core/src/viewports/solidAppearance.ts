/**
 * Apply document appearance onto tessellated solid meshes (shaded view).
 * Line view parks the original material and is left alone here.
 */

import * as THREE from "three";
import {
  cssHexToNumber,
  knownFaceKeysFromGroups,
  resolveBodyDisplayColor,
  resolveFaceDisplayColor,
} from "../domain/appearance";
import { faceKeyFromHash, forEachFaceGroup } from "../domain/topology";
import type { CadDocument } from "../domain/types";
import { retargetParkedOriginal } from "./parkedMaterials";

export const SOLID_COLOR = 0x6bcf8e;
export const SOLID_SELECTED = 0x4a9eff;

function makePhysical(hex: number, selected: boolean): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: hex,
    metalness: 0.22,
    roughness: 0.38,
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
    side: THREE.DoubleSide,
    wireframe: false,
    emissive: selected ? 0x0a2860 : 0x000000,
    emissiveIntensity: selected ? 0.35 : 0,
  });
}

function disposeMaterials(
  mat: THREE.Material | THREE.Material[] | undefined,
  keep: THREE.Material | THREE.Material[] | undefined,
): void {
  if (!mat) return;
  const keepSet = new Set(
    keep ? (Array.isArray(keep) ? keep : [keep]) : [],
  );
  const list = Array.isArray(mat) ? mat : [mat];
  for (const m of list) {
    if (!keepSet.has(m)) m.dispose();
  }
}

function assignMaterials(
  mesh: THREE.Mesh,
  next: THREE.Material | THREE.Material[],
): void {
  if (retargetParkedOriginal(mesh, next)) return;
  const prev = mesh.material;
  mesh.material = next;
  disposeMaterials(prev, next);
}

function applyGroups(
  geo: THREE.BufferGeometry,
  faceGroups: Int32Array,
  colorOf: (faceKey: string) => string,
): THREE.MeshPhysicalMaterial[] {
  geo.clearGroups();
  const index = new Map<string, number>();
  const materials: THREE.MeshPhysicalMaterial[] = [];
  const matFor = (hex: string) => {
    let i = index.get(hex);
    if (i == null) {
      i = materials.length;
      index.set(hex, i);
      materials.push(makePhysical(cssHexToNumber(hex), false));
    }
    return i;
  };
  const nTri = geo.index ? Math.floor(geo.index.count / 3) : 0;
  forEachFaceGroup(
    faceGroups,
    (triStart, triCount, hash) => {
      const faceKey = faceKeyFromHash(hash);
      geo.addGroup(triStart * 3, triCount * 3, matFor(colorOf(faceKey)));
    },
    nTri,
  );
  return materials;
}

/** Paint one solid mesh from document appearance (or selection highlight). */
export function paintSolidMesh(
  mesh: THREE.Mesh,
  doc: CadDocument,
  selected: boolean,
): void {
  if (mesh.userData.simulationOverlay) return; // heatmap owns the display material
  const featureId = mesh.userData.featureId as string | undefined;
  if (!featureId) return;
  mesh.userData.baseColor = cssHexToNumber(
    resolveBodyDisplayColor(doc, featureId),
  );
  if (selected) {
    const geo = mesh.geometry;
    geo.clearGroups();
    assignMaterials(mesh, makePhysical(SOLID_SELECTED, true));
    return;
  }
  const groups = mesh.userData.faceGroups as Int32Array | undefined;
  const known = knownFaceKeysFromGroups(groups);
  const body = resolveBodyDisplayColor(doc, featureId);
  if (!groups || groups.length < 3) {
    mesh.geometry.clearGroups();
    assignMaterials(mesh, makePhysical(cssHexToNumber(body), false));
    return;
  }
  let anyFaceOverride = false;
  for (const key of known) {
    if (resolveFaceDisplayColor(doc, featureId, key, known) !== body) {
      anyFaceOverride = true;
      break;
    }
  }
  if (!anyFaceOverride) {
    mesh.geometry.clearGroups();
    assignMaterials(mesh, makePhysical(cssHexToNumber(body), false));
    return;
  }
  const materials = applyGroups(mesh.geometry, groups, (faceKey) =>
    resolveFaceDisplayColor(doc, featureId, faceKey, known),
  );
  assignMaterials(
    mesh,
    materials.length === 1 ? materials[0]! : materials,
  );
}

export function paintSolidMeshes(
  meshes: THREE.Mesh[],
  doc: CadDocument,
  selectedFeatureIds: ReadonlySet<string> | string | null,
): void {
  const ids =
    selectedFeatureIds instanceof Set
      ? selectedFeatureIds
      : selectedFeatureIds
        ? new Set([selectedFeatureIds])
        : new Set<string>();
  for (const mesh of meshes) {
    const id = mesh.userData.featureId as string | undefined;
    paintSolidMesh(mesh, doc, !!id && ids.has(id));
  }
}

/**
 * Subtle Instant3D hover glow. Skips meshes already painted as selected.
 */
export function applySolidHover(
  meshes: THREE.Mesh[],
  hoverFeatureId: string | null,
  selectedFeatureIds: ReadonlySet<string>,
): void {
  for (const mesh of meshes) {
    const id = mesh.userData.featureId as string | undefined;
    if (!id || selectedFeatureIds.has(id)) continue;
    const hovered = hoverFeatureId === id;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!(m instanceof THREE.MeshPhysicalMaterial)) continue;
      m.emissive.setHex(hovered ? 0x0a2860 : 0x000000);
      m.emissiveIntensity = hovered ? 0.18 : 0;
    }
  }
}

export function applyWireframe(meshes: THREE.Mesh[], on: boolean) {
  for (const mesh of meshes) {
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      for (const m of mat) {
        if (m instanceof THREE.MeshPhysicalMaterial) m.wireframe = on;
      }
    } else if (mat instanceof THREE.MeshPhysicalMaterial) {
      mat.wireframe = on;
    }
  }
}
