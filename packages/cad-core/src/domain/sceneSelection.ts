/**
 * Transient 3D multi-selection (bodies / faces / sketches).
 * Runtime only — not stored on CadDocument, not hashed.
 */

import type { FaceRef, SelectionFilter } from "./topology";

export type SceneSelectionItem =
  | { kind: "body"; featureId: string }
  | { kind: "face"; featureId: string; faceKey: string; faceIndex?: number }
  | { kind: "sketch"; featureId: string };

export type ScenePick = SceneSelectionItem | { kind: "empty" };

export function sceneSelectionKey(item: SceneSelectionItem): string {
  if (item.kind === "face") return `face:${item.featureId}:${item.faceKey}`;
  return `${item.kind}:${item.featureId}`;
}

export function itemMatchesFilter(
  item: SceneSelectionItem,
  filter: SelectionFilter,
): boolean {
  if (filter === "body") return item.kind === "body";
  if (filter === "face") return item.kind === "face";
  if (filter === "sketch") return item.kind === "sketch";
  return false;
}

/** Drop items that the new Body/Face/Sketch filter cannot hold. */
export function retainSceneSelectionForFilter(
  current: readonly SceneSelectionItem[],
  filter: SelectionFilter,
): SceneSelectionItem[] {
  return current.filter((item) => itemMatchesFilter(item, filter));
}

/**
 * Shift+click toggles when `additive`. Plain click replaces.
 * Empty click without Shift clears; empty + Shift leaves the set.
 * Picks that do not match the current filter are ignored.
 */
export function applySceneClick(
  current: readonly SceneSelectionItem[],
  pick: ScenePick,
  opts: { additive: boolean; filter: SelectionFilter },
): SceneSelectionItem[] {
  if (pick.kind === "empty") {
    return opts.additive ? [...current] : [];
  }
  if (!itemMatchesFilter(pick, opts.filter)) return [...current];
  if (!opts.additive) return [pick];
  const key = sceneSelectionKey(pick);
  if (current.some((s) => sceneSelectionKey(s) === key)) {
    return current.filter((s) => sceneSelectionKey(s) !== key);
  }
  return [...current, pick];
}

export function sceneSelectionCounts(items: readonly SceneSelectionItem[]): {
  bodyCount: number;
  faceCount: number;
  sketchCount: number;
} {
  let bodyCount = 0;
  let faceCount = 0;
  let sketchCount = 0;
  for (const item of items) {
    if (item.kind === "body") bodyCount += 1;
    else if (item.kind === "face") faceCount += 1;
    else sketchCount += 1;
  }
  return { bodyCount, faceCount, sketchCount };
}

export function selectedSolidFeatureIds(
  items: readonly SceneSelectionItem[],
): string[] {
  const ids = new Set<string>();
  for (const item of items) {
    if (item.kind === "body" || item.kind === "face") ids.add(item.featureId);
  }
  return [...ids];
}

/** Map a scene set onto the existing single-selection fields. */
export function primaryFromSceneSelection(items: readonly SceneSelectionItem[]): {
  activeFeatureId: string | null;
  selectedFace: FaceRef | null;
} {
  const last = items[items.length - 1];
  const faces = items.filter(
    (i): i is Extract<SceneSelectionItem, { kind: "face" }> => i.kind === "face",
  );
  return {
    activeFeatureId: last?.featureId ?? null,
    selectedFace:
      faces.length === 1
        ? {
            featureId: faces[0]!.featureId,
            faceKey: faces[0]!.faceKey,
            faceIndex: faces[0]!.faceIndex,
          }
        : null,
  };
}

export function appearanceTargetsFromScene(
  items: readonly SceneSelectionItem[],
): Array<
  | { kind: "body"; featureId: string }
  | { kind: "face"; featureId: string; faceKey: string }
> {
  const out: Array<
    | { kind: "body"; featureId: string }
    | { kind: "face"; featureId: string; faceKey: string }
  > = [];
  for (const item of items) {
    if (item.kind === "body") {
      out.push({ kind: "body", featureId: item.featureId });
    } else if (item.kind === "face") {
      out.push({
        kind: "face",
        featureId: item.featureId,
        faceKey: item.faceKey,
      });
    }
  }
  return out;
}
