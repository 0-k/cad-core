import { describe, expect, it } from "vitest";
import { createDefaultDocument } from "./document";
import { visibleEntities } from "./document";
import {
  applyLayerVisibilityCommand,
  customFrameHashKey,
  layerCustomFrameHashKey,
  layerFrame,
  layerIsCustom,
  layerShowsSketchPlaneRect,
  layerVisibilityState,
  sketchCustomFrameHashKey,
} from "./layers";
import { migrateDocument } from "./migrate";
import { isValidFrame } from "./planeFrame";
import type { CadDocument, CadLayer } from "./types";

describe("layerFrame", () => {
  it("derives a top frame from offsetZMm along +Z", () => {
    const doc = createDefaultDocument("t");
    const layer = doc.layers[0]!;
    layer.offsetZMm = 16;
    const f = layerFrame(doc, layer.id);
    expect(f.origin).toEqual({ x: 0, y: 0, z: 16 });
    expect(f.n).toEqual({ x: 0, y: 0, z: 1 });
    expect(isValidFrame(f)).toBe(true);
    expect(layerIsCustom(doc, layer.id)).toBe(false);
  });

  it("returns the stored custom frame plus offset along n", () => {
    const doc = createDefaultDocument("c");
    const layer: CadLayer = {
      ...doc.layers[0]!,
      plane: "custom",
      offsetZMm: 4,
      frame: {
        origin: { x: 10, y: 0, z: 20 },
        u: { x: 1, y: 0, z: 0 },
        v: { x: 0, y: 1, z: 0 },
        n: { x: 0, y: 0, z: 1 },
      },
    };
    doc.layers[0] = layer;
    expect(layerIsCustom(doc, layer.id)).toBe(true);
    const f = layerFrame(doc, layer.id);
    expect(f.origin).toEqual({ x: 10, y: 0, z: 24 });
    expect(f.n).toEqual({ x: 0, y: 0, z: 1 });
  });

  it("does not append a frame hash for a standard-plane sketch", () => {
    const doc = createDefaultDocument("h");
    doc.entities = {
      e1: {
        id: "e1",
        type: "circle",
        layerId: doc.layers[0]!.id,
        center: { x: 0, y: 0 },
        radius: 5,
      },
    };
    doc.features = {
      sk: { id: "sk", kind: "sketch", profileEntityIds: ["e1"] },
    };
    expect(sketchCustomFrameHashKey(doc, "sk")).toBe("");
  });

  it("appends :frm: only for a custom layer", () => {
    const doc = createDefaultDocument("frm");
    const layer = doc.layers[0]!;
    expect(layerCustomFrameHashKey(doc, layer.id)).toBe("");
    expect(customFrameHashKey(undefined)).toBe("");
    layer.plane = "custom";
    layer.frame = {
      origin: { x: 0, y: 0, z: 20 },
      u: { x: 1, y: 0, z: 0 },
      v: { x: 0, y: 1, z: 0 },
      n: { x: 0, y: 0, z: 1 },
    };
    const key = layerCustomFrameHashKey(doc, layer.id);
    expect(key.startsWith(":frm:")).toBe(true);
    expect(key).toBe(customFrameHashKey(layer.frame));
  });
});

describe("migrateDocument custom plane", () => {
  it("keeps an old document without frame identical aside from defaults", () => {
    const raw = {
      version: 2,
      name: "old",
      unit: "mm",
      layers: [
        {
          id: "L",
          name: "Layer 1",
          color: "#1a1a1a",
          visible: true,
          locked: false,
          strokeWidthMm: 0.25,
          plane: "top",
          offsetZMm: 0,
        },
      ],
      entities: {},
      entityOrder: [],
    } as unknown as CadDocument;
    const next = migrateDocument(raw);
    expect(next.layers[0]!.plane).toBe("top");
    expect(next.layers[0]!.frame).toBeUndefined();
  });

  it("preserves plane custom + frame on reload", () => {
    const frame = {
      origin: { x: 1, y: 2, z: 3 },
      u: { x: 1, y: 0, z: 0 },
      v: { x: 0, y: 1, z: 0 },
      n: { x: 0, y: 0, z: 1 },
    };
    const raw = {
      version: 2,
      name: "custom",
      unit: "mm",
      layers: [
        {
          id: "L",
          name: "Face 1",
          color: "#1a1a1a",
          visible: true,
          locked: false,
          strokeWidthMm: 0.25,
          plane: "custom",
          offsetZMm: 0,
          frame,
        },
      ],
      entities: {},
      entityOrder: [],
    } as unknown as CadDocument;
    const next = migrateDocument(raw);
    expect(next.layers[0]!.plane).toBe("custom");
    expect(next.layers[0]!.frame).toEqual(frame);
  });
});

describe("layer visibility commands", () => {
  function twoLayerDoc() {
    const doc = createDefaultDocument("vis");
    const a = doc.layers[0]!;
    const b: CadLayer = {
      ...a,
      id: "L2",
      name: "Layer 2",
    };
    doc.layers = [a, b];
    doc.entities = {
      e1: {
        id: "e1",
        type: "circle",
        layerId: a.id,
        center: { x: 0, y: 0 },
        radius: 5,
      },
      e2: {
        id: "e2",
        type: "circle",
        layerId: b.id,
        center: { x: 10, y: 0 },
        radius: 5,
      },
    };
    doc.entityOrder = ["e1", "e2"];
    return { doc, a, b };
  }

  it("hides only the plane rectangle while entities stay visible", () => {
    const { doc, a } = twoLayerDoc();
    doc.layers = applyLayerVisibilityCommand(doc.layers, a.id, "hideLayerOnly");
    const layer = doc.layers[0]!;
    expect(layerVisibilityState(layer)).toBe("planeHidden");
    expect(layerShowsSketchPlaneRect(layer)).toBe(false);
    expect(layer.visible).toBe(true);
    expect(visibleEntities(doc).map((e) => e.id)).toEqual(["e1", "e2"]);
  });

  it("hides plane and content together", () => {
    const { doc, a } = twoLayerDoc();
    doc.layers = applyLayerVisibilityCommand(
      doc.layers,
      a.id,
      "hideLayerAndContent",
    );
    expect(layerShowsSketchPlaneRect(doc.layers[0]!)).toBe(false);
    expect(visibleEntities(doc).map((e) => e.id)).toEqual(["e2"]);
  });

  it("show restores plane fill/outline and content", () => {
    const { doc, a } = twoLayerDoc();
    doc.layers = applyLayerVisibilityCommand(doc.layers, a.id, "hideLayerOnly");
    doc.layers = applyLayerVisibilityCommand(doc.layers, a.id, "show");
    expect(layerShowsSketchPlaneRect(doc.layers[0]!)).toBe(true);
    expect(visibleEntities(doc)).toHaveLength(2);
  });

  it("show only this isolates content without dropping the plane flag", () => {
    const { doc, a } = twoLayerDoc();
    doc.layers = applyLayerVisibilityCommand(doc.layers, a.id, "showOnlyThis");
    expect(doc.layers[0]!.visible).toBe(true);
    expect(doc.layers[1]!.visible).toBe(false);
    expect(layerShowsSketchPlaneRect(doc.layers[0]!)).toBe(true);
    expect(visibleEntities(doc).map((e) => e.id)).toEqual(["e1"]);
  });

  it("show all restores other layers' content", () => {
    const { doc, a } = twoLayerDoc();
    doc.layers = applyLayerVisibilityCommand(doc.layers, a.id, "showOnlyThis");
    doc.layers = applyLayerVisibilityCommand(doc.layers, a.id, "showAll");
    expect(doc.layers.every((l) => l.visible)).toBe(true);
    expect(visibleEntities(doc)).toHaveLength(2);
  });
});
