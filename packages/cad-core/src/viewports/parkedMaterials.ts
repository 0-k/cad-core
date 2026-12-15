/**
 * Shared parking for line-view and simulation overlays.
 *
 * Both modes store the *shaded* original material. Display materials
 * (white line-view fill, heatmap Lambert) must never be parked as the
 * original, and must never be disposed if they still are the original.
 */

import * as THREE from "three";

export const LINE_VIEW_ORIGINAL_KEY = "lineViewOriginalMaterial";
export const SIM_ORIGINAL_KEY = "simulationOriginalMaterial";
export const SIM_OVERLAY_FLAG = "simulationOverlay";

export function parkedOriginalOf(
  mesh: THREE.Mesh,
): THREE.Material | THREE.Material[] | undefined {
  return (
    (mesh.userData[SIM_ORIGINAL_KEY] as
      | THREE.Material
      | THREE.Material[]
      | undefined) ??
    (mesh.userData[LINE_VIEW_ORIGINAL_KEY] as
      | THREE.Material
      | THREE.Material[]
      | undefined)
  );
}

/** Remember the shaded original under `key` (never a mode-specific display). */
export function parkOriginal(
  mesh: THREE.Mesh,
  key: string,
): THREE.Material | THREE.Material[] {
  const orig = parkedOriginalOf(mesh) ?? mesh.material;
  mesh.userData[key] = orig;
  return orig;
}

export function isParkedOriginal(
  mesh: THREE.Mesh,
  mat: THREE.Material | THREE.Material[] | undefined,
): boolean {
  if (!mat) return false;
  return (
    mat === mesh.userData[SIM_ORIGINAL_KEY] ||
    mat === mesh.userData[LINE_VIEW_ORIGINAL_KEY]
  );
}

export function disposeDisplayMaterial(
  mesh: THREE.Mesh,
  mat: THREE.Material | THREE.Material[] | undefined,
): void {
  if (!mat || isParkedOriginal(mesh, mat)) return;
  if (Array.isArray(mat)) {
    for (const m of mat) {
      if (!isParkedOriginal(mesh, m)) m.dispose();
    }
  } else {
    mat.dispose();
  }
}

/** Appearance edits while a mode is active update every park slot. */
export function retargetParkedOriginal(
  mesh: THREE.Mesh,
  next: THREE.Material | THREE.Material[],
): boolean {
  const line = mesh.userData[LINE_VIEW_ORIGINAL_KEY] as
    | THREE.Material
    | THREE.Material[]
    | undefined;
  const sim = mesh.userData[SIM_ORIGINAL_KEY] as
    | THREE.Material
    | THREE.Material[]
    | undefined;
  if (!line && !sim) return false;
  if (line) mesh.userData[LINE_VIEW_ORIGINAL_KEY] = next;
  if (sim) mesh.userData[SIM_ORIGINAL_KEY] = next;
  const prev = line ?? sim;
  if (prev && prev !== next) {
    if (Array.isArray(prev)) prev.forEach((m) => m.dispose());
    else prev.dispose();
  }
  return true;
}
