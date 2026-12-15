import * as THREE from "three";
import {
  LINE_VIEW_ORIGINAL_KEY,
  SIM_OVERLAY_FLAG,
  disposeDisplayMaterial,
  parkOriginal,
  parkedOriginalOf,
} from "./parkedMaterials";

const FILL = 0xffffff;
const EDGE = 0x000000;

export function makeLineViewFillMaterial(): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: FILL,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  mat.userData.lineViewFill = true;
  return mat;
}

export function makeLineViewEdgeMaterial(): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({
    color: EDGE,
    depthTest: true,
    depthWrite: false,
  });
}

export function swapToLineViewMaterials(meshes: THREE.Mesh[]): void {
  for (const mesh of meshes) {
    parkOriginal(mesh, LINE_VIEW_ORIGINAL_KEY);
    if (mesh.userData[SIM_OVERLAY_FLAG]) continue;
    const current = mesh.material;
    if (
      current instanceof THREE.MeshBasicMaterial &&
      current.userData.lineViewFill
    ) {
      continue;
    }
    mesh.material = makeLineViewFillMaterial();
    disposeDisplayMaterial(mesh, current);
  }
}

export function restoreLineViewMaterials(meshes: THREE.Mesh[]): void {
  for (const mesh of meshes) {
    if (!mesh.userData[LINE_VIEW_ORIGINAL_KEY]) continue;
    const orig = parkedOriginalOf(mesh);
    const current = mesh.material;
    delete mesh.userData[LINE_VIEW_ORIGINAL_KEY];
    if (mesh.userData[SIM_OVERLAY_FLAG]) {
      // Overlay owns the display; do not restore or dispose it.
      continue;
    }
    if (orig) mesh.material = orig;
    disposeDisplayMaterial(mesh, current);
  }
}

export function makeLineViewEdgeObject(points: Float32Array): THREE.Line {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(points, 3));
  const line = new THREE.Line(geo, makeLineViewEdgeMaterial());
  line.renderOrder = 5;
  return line;
}

export function disposeLineObjects(
  scene: THREE.Scene,
  lines: THREE.Line[],
): void {
  for (const line of lines) {
    scene.remove(line);
    line.geometry.dispose();
    (line.material as THREE.Material).dispose();
  }
  lines.length = 0;
}

export function setObjectsVisible(
  objects: Iterable<THREE.Object3D | null | undefined>,
  visible: boolean,
): void {
  for (const obj of objects) {
    if (obj) obj.visible = visible;
  }
}
