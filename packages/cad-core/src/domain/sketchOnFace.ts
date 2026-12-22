/**
 * SolidWorks-style sketch-on-face: a new custom sketch layer aligned to a
 * selected 3D face plane (origin + orthonormal basis).
 */
import { newId } from "./ids";
import { isValidFrame, roundFrame, type PlaneFrame } from "./planeFrame";
import type { CadDocument, CadLayer } from "./types";
import type { FaceRef } from "./topology";

export type SelectedFaceSketchInfo = {
  planar?: boolean;
  frame?: PlaneFrame | null;
};

function nextNamedIndex(layers: CadLayer[], prefix: string): number {
  const re = new RegExp(`^${prefix} (\\d+)$`);
  let max = 0;
  for (const l of layers) {
    const m = re.exec(l.name);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
}

/**
 * True when starting a 2D sketch should auto-create a layer on the
 * currently selected planar 3D face instead of using the active XY/XZ/YZ layer.
 */
export function shouldBeginSketchOnFace(
  face: FaceRef | null | undefined,
  info: SelectedFaceSketchInfo | null | undefined,
): boolean {
  return !!face && info?.planar === true;
}

/**
 * True when `info` carries a valid plane we can instantiate immediately
 * (no extra OCCT round-trip). Viewport still prefers OCCT UV origin when live.
 */
export function selectedFaceHasSketchFrame(
  info: SelectedFaceSketchInfo | null | undefined,
): info is SelectedFaceSketchInfo & { frame: PlaneFrame } {
  return isValidFrame(info?.frame);
}

export function createSketchLayerFromFace(
  doc: CadDocument,
  frame: PlaneFrame,
  name?: string,
): { doc: CadDocument; layer: CadLayer } {
  const n = nextNamedIndex(doc.layers, "Face");
  const layer: CadLayer = {
    id: newId("layer"),
    name: name ?? `Face ${n}`,
    color: "#1a1a1a",
    visible: true,
    locked: false,
    strokeWidthMm: 0.25,
    plane: "custom",
    offsetZMm: 0,
    frame: roundFrame(frame),
  };
  return {
    doc: { ...doc, layers: [...doc.layers, layer] },
    layer,
  };
}

/**
 * Decide how to enter 2D sketch from a 3D face selection.
 * `createLayer` includes the new document; `plain2d` means use the active
 * standard-plane layer (XY/XZ/YZ) with no document change.
 */
export function beginSketchFromSelectedFace(
  doc: CadDocument,
  face: FaceRef | null | undefined,
  info: SelectedFaceSketchInfo | null | undefined,
):
  | { action: "createLayer"; doc: CadDocument; layer: CadLayer }
  | { action: "pendingOcct" }
  | { action: "plain2d" } {
  if (!shouldBeginSketchOnFace(face, info)) return { action: "plain2d" };
  if (selectedFaceHasSketchFrame(info)) {
    const created = createSketchLayerFromFace(doc, info.frame);
    return { action: "createLayer", ...created };
  }
  return { action: "pendingOcct" };
}
