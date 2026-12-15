import { describe, expect, it } from "vitest";
import { createDefaultDocument } from "./document";
import {
  customFrameHashKey,
  layerCustomFrameHashKey,
  layerFrame,
  layerIsCustom,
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
