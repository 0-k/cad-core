/**
 * Intent for the new-layer plane dialog. Pure so cancel / default Top
 * can be tested without the React popup.
 */
import type { SelectionFilter } from "./topology";
import type { SketchPlaneId } from "./types";

export type NewLayerDialogResult =
  | { kind: "cancel" }
  | { kind: "principal"; plane: SketchPlaneId; offsetMm: number }
  | { kind: "pickFace" }
  | { kind: "pickPoints" };

/** Enter in the dialog with no change — same as today's Add layer. */
export const DEFAULT_NEW_LAYER_RESULT: NewLayerDialogResult = {
  kind: "principal",
  plane: "top",
  offsetMm: 0,
};

export type NewLayerIntent =
  | { action: "none" }
  | { action: "createPrincipal"; plane: SketchPlaneId; offsetMm: number }
  | { action: "pickFace" }
  | { action: "pickPoints" };

export function intentFromNewLayerDialog(
  result: NewLayerDialogResult,
): NewLayerIntent {
  if (result.kind === "cancel") return { action: "none" };
  if (result.kind === "principal") {
    return {
      action: "createPrincipal",
      plane: result.plane,
      offsetMm: result.offsetMm,
    };
  }
  return { action: result.kind };
}

/** Pick-a-face forces the 3D filter to `face`; 3-point pick leaves it. */
export function selectionFilterForLayerCreatePick(
  kind: "face" | "points",
  current: SelectionFilter,
): SelectionFilter {
  return kind === "face" ? "face" : current;
}

/**
 * After cancelling or finishing "Pick a face", put the filter back.
 * 3-point pick never changed it, so keep `current`.
 */
export function restoreSelectionFilterAfterLayerCreatePick(
  pickKind: "face" | "points" | null,
  saved: SelectionFilter,
  current: SelectionFilter,
): SelectionFilter {
  return pickKind === "face" ? saved : current;
}
