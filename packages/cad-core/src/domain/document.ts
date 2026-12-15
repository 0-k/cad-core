import { newId } from "./ids";
import type { CadDocument, CadEntity, CadLayer } from "./types";
import { DEFAULT_SHEET } from "./types";

export const DEFAULT_LAYER_COLOR = "#1a1a1a";

export function createDefaultDocument(name = "Untitled"): CadDocument {
  const layerId = newId("layer");
  const layer: CadLayer = {
    id: layerId,
    name: "Layer 1",
    color: DEFAULT_LAYER_COLOR,
    visible: true,
    locked: false,
    strokeWidthMm: 0.25,
    plane: "top",
    offsetZMm: 0,
  };
  const sheet = DEFAULT_SHEET();
  sheet.titleBlock.title = name;
  return {
    version: 2,
    name,
    unit: "mm",
    layers: [layer],
    entities: {},
    entityOrder: [],
    constraints: [],
    features: {},
    featureOrder: [],
    bom: [],
    sheet,
  };
}

export function cloneDocument(doc: CadDocument): CadDocument {
  return structuredClone(doc);
}

export function getActiveLayer(
  doc: CadDocument,
  activeLayerId: string,
): CadLayer | undefined {
  return doc.layers.find((l) => l.id === activeLayerId);
}

export function visibleEntities(doc: CadDocument): CadEntity[] {
  const visible = new Set(
    doc.layers.filter((l) => l.visible).map((l) => l.id),
  );
  return doc.entityOrder
    .map((id) => doc.entities[id])
    .filter((e): e is CadEntity => !!e && visible.has(e.layerId));
}

export function addEntity(doc: CadDocument, entity: CadEntity): CadDocument {
  return {
    ...doc,
    entities: { ...doc.entities, [entity.id]: entity },
    entityOrder: [...doc.entityOrder, entity.id],
  };
}

export function removeEntities(
  doc: CadDocument,
  ids: Iterable<string>,
): CadDocument {
  const remove = new Set(ids);
  const entities = { ...doc.entities };
  for (const id of remove) delete entities[id];
  return {
    ...doc,
    entities,
    entityOrder: doc.entityOrder.filter((id) => !remove.has(id)),
  };
}

export function updateEntity(
  doc: CadDocument,
  entity: CadEntity,
): CadDocument {
  if (!doc.entities[entity.id]) return doc;
  return {
    ...doc,
    entities: { ...doc.entities, [entity.id]: entity },
  };
}
