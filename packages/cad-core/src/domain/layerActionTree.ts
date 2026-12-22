/**
 * Unified Layers & Actions tree: sketch planes (layers) as parents,
 * with associated sketch and 3D features nested underneath.
 */
import {
  buildFeatureTree,
  featureParentId,
  listFeatures,
  reverseFeatureTreeRoots,
  type FeatureTreeNode,
} from "./features";
import { sketchLayerId } from "./layers";
import type { CadDocument, CadLayer } from "./types";

export type LayerActionNode = {
  kind: "layer";
  layer: CadLayer;
  children: FeatureTreeNode[];
};

export type LayerActionForest = {
  /** Document layers in order; each holds the feature trees that live on it. */
  layers: LayerActionNode[];
  /** Root features that could not be tied to a layer (no sketch/entities). */
  unassigned: FeatureTreeNode[];
};

function walkParentToSketchLayer(
  doc: CadDocument,
  featureId: string,
  seen: Set<string>,
): string | undefined {
  if (seen.has(featureId)) return undefined;
  seen.add(featureId);
  const f = doc.features?.[featureId];
  if (!f) return undefined;
  if (f.kind === "sketch") return sketchLayerId(doc, f.id);
  if (f.kind === "pipe") {
    for (const eid of f.pathEntityIds) {
      const e = doc.entities[eid];
      if (e) return e.layerId;
    }
  }
  const parent = featureParentId(f, doc.featureOrder ?? []);
  if (parent) return walkParentToSketchLayer(doc, parent, seen);
  return undefined;
}

/**
 * Layer that owns this feature in the unified tree: the sketch plane of
 * its sketch (or first path entity for a pipe). Walks the feature parent
 * chain. Undefined when nothing in the chain sits on a document layer.
 */
export function featureOwningLayerId(
  doc: CadDocument,
  featureId: string,
): string | undefined {
  return walkParentToSketchLayer(doc, featureId, new Set());
}

/**
 * Nest feature trees under the layer/sketch plane they belong to.
 * Sibling order inside a layer follows `featureOrder` (same as `buildFeatureTree`).
 */
export function buildLayerActionTree(doc: CadDocument): LayerActionForest {
  const features = listFeatures(doc);
  const roots = buildFeatureTree(features);
  const known = new Set(doc.layers.map((l) => l.id));
  const byLayer = new Map<string, FeatureTreeNode[]>();
  const unassigned: FeatureTreeNode[] = [];
  for (const node of roots) {
    const layerId = featureOwningLayerId(doc, node.feature.id);
    if (layerId && known.has(layerId)) {
      const list = byLayer.get(layerId) ?? [];
      list.push(node);
      byLayer.set(layerId, list);
    } else {
      unassigned.push(node);
    }
  }
  return {
    layers: doc.layers.map((layer) => ({
      kind: "layer",
      layer,
      children: byLayer.get(layer.id) ?? [],
    })),
    unassigned,
  };
}

/** Same as `buildLayerActionTree`, but newest features first inside each layer. */
export function buildLayerActionTreeLatestFirst(
  doc: CadDocument,
): LayerActionForest {
  const forest = buildLayerActionTree(doc);
  return {
    layers: forest.layers.map((n) => ({
      ...n,
      children: reverseFeatureTreeRoots(n.children),
    })),
    unassigned: reverseFeatureTreeRoots(forest.unassigned),
  };
}

export function layerActionFeatureIds(node: LayerActionNode): string[] {
  const ids: string[] = [];
  const walk = (n: FeatureTreeNode) => {
    ids.push(n.feature.id);
    n.children.forEach(walk);
  };
  node.children.forEach(walk);
  return ids;
}

export function featureIsUnderLayer(
  forest: LayerActionForest,
  layerId: string,
  featureId: string,
): boolean {
  const node = forest.layers.find((n) => n.layer.id === layerId);
  if (!node) return false;
  return layerActionFeatureIds(node).includes(featureId);
}