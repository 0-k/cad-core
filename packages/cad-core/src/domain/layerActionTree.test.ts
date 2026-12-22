import { describe, expect, it } from "vitest";
import { addEntity, createDefaultDocument } from "./document";
import {
  addFeature,
  createBooleanFeature,
  createExtrudeFeature,
  createFilletFeature,
  createPipeFeature,
  createSketchFeature,
} from "./features";
import {
  buildLayerActionTree,
  buildLayerActionTreeLatestFirst,
  featureIsUnderLayer,
  featureOwningLayerId,
  layerActionFeatureIds,
} from "./layerActionTree";
import type { CadLayer, PlaneFrameJson } from "./types";

const FACE_FRAME: PlaneFrameJson = {
  origin: { x: 10, y: 0, z: 20 },
  u: { x: 1, y: 0, z: 0 },
  v: { x: 0, y: 0, z: 1 },
  n: { x: 0, y: 1, z: 0 },
};

function withRect(
  doc: ReturnType<typeof createDefaultDocument>,
  id: string,
  layerId: string,
) {
  return addEntity(doc, {
    id,
    type: "rect",
    layerId,
    origin: { x: 0, y: 0 },
    width: 10,
    height: 20,
  });
}

describe("unified layer↔action tree", () => {
  it("lists every layer even when no features exist", () => {
    const doc = createDefaultDocument("empty");
    const forest = buildLayerActionTree(doc);
    expect(forest.layers).toHaveLength(1);
    expect(forest.layers[0]!.layer.id).toBe(doc.layers[0]!.id);
    expect(forest.layers[0]!.children).toEqual([]);
    expect(forest.unassigned).toEqual([]);
  });

  it("nests a sketch and its extrude under the sketch's layer", () => {
    let doc = createDefaultDocument("box");
    const layerId = doc.layers[0]!.id;
    doc = withRect(doc, "e-rect", layerId);
    const sketch = createSketchFeature(["e-rect"]);
    sketch.id = "sk";
    doc = addFeature(doc, sketch);
    const extrude = createExtrudeFeature("sk", 20);
    extrude.id = "ex";
    doc = addFeature(doc, extrude);
    const fillet = createFilletFeature("ex", 1);
    fillet.id = "fil";
    doc = addFeature(doc, fillet);

    expect(featureOwningLayerId(doc, "sk")).toBe(layerId);
    expect(featureOwningLayerId(doc, "ex")).toBe(layerId);
    expect(featureOwningLayerId(doc, "fil")).toBe(layerId);

    const forest = buildLayerActionTree(doc);
    expect(forest.layers).toHaveLength(1);
    expect(forest.unassigned).toEqual([]);
    const root = forest.layers[0]!.children;
    expect(root).toHaveLength(1);
    expect(root[0]!.feature.id).toBe("sk");
    expect(root[0]!.children[0]!.feature.id).toBe("ex");
    expect(root[0]!.children[0]!.children[0]!.feature.id).toBe("fil");
    expect(featureIsUnderLayer(forest, layerId, "fil")).toBe(true);
    expect(layerActionFeatureIds(forest.layers[0]!)).toEqual(["sk", "ex", "fil"]);
  });

  it("groups sketches on different layers / sketch planes separately", () => {
    let doc = createDefaultDocument("two");
    const top = doc.layers[0]!;
    const front: CadLayer = {
      ...top,
      id: "L-front",
      name: "Front",
      plane: "front",
    };
    doc.layers = [top, front];
    doc = withRect(doc, "e-top", top.id);
    doc = withRect(doc, "e-front", front.id);
    const skTop = createSketchFeature(["e-top"]);
    skTop.id = "sk-top";
    doc = addFeature(doc, skTop);
    const exTop = createExtrudeFeature("sk-top", 5);
    exTop.id = "ex-top";
    doc = addFeature(doc, exTop);
    const skFront = createSketchFeature(["e-front"]);
    skFront.id = "sk-front";
    doc = addFeature(doc, skFront);
    const exFront = createExtrudeFeature("sk-front", 8);
    exFront.id = "ex-front";
    doc = addFeature(doc, exFront);

    const forest = buildLayerActionTree(doc);
    expect(forest.layers).toHaveLength(2);
    expect(forest.layers[0]!.layer.id).toBe(top.id);
    expect(forest.layers[0]!.children.map((n) => n.feature.id)).toEqual([
      "sk-top",
    ]);
    expect(forest.layers[1]!.layer.id).toBe("L-front");
    expect(forest.layers[1]!.children.map((n) => n.feature.id)).toEqual([
      "sk-front",
    ]);
    expect(featureIsUnderLayer(forest, top.id, "ex-front")).toBe(false);
    expect(featureIsUnderLayer(forest, "L-front", "ex-front")).toBe(true);
  });

  it("links a face-aligned custom layer to its sketch and 3D children", () => {
    let doc = createDefaultDocument("face");
    const faceLayer: CadLayer = {
      id: "L-face",
      name: "Face 1",
      color: "#1a1a1a",
      visible: true,
      locked: false,
      strokeWidthMm: 0.25,
      plane: "custom",
      offsetZMm: 0,
      frame: FACE_FRAME,
    };
    doc.layers = [...doc.layers, faceLayer];
    doc = withRect(doc, "e-face", faceLayer.id);
    const sketch = createSketchFeature(["e-face"]);
    sketch.id = "sk-face";
    doc = addFeature(doc, sketch);
    const extrude = createExtrudeFeature("sk-face", 12);
    extrude.id = "ex-face";
    doc = addFeature(doc, extrude);

    const forest = buildLayerActionTree(doc);
    const node = forest.layers.find((n) => n.layer.id === "L-face");
    expect(node?.layer.plane).toBe("custom");
    expect(node?.layer.frame).toEqual(FACE_FRAME);
    expect(node?.children[0]!.feature.id).toBe("sk-face");
    expect(node?.children[0]!.children[0]!.feature.id).toBe("ex-face");
    expect(forest.layers[0]!.children).toEqual([]);
  });

  it("keeps a join/cut under the target body while the cut sketch stays on its layer", () => {
    let doc = createDefaultDocument("cut");
    const baseLayer = doc.layers[0]!;
    const cutLayer: CadLayer = {
      ...baseLayer,
      id: "L-cut",
      name: "Cut plane",
      plane: "front",
    };
    doc.layers = [baseLayer, cutLayer];
    doc = withRect(doc, "e-base", baseLayer.id);
    doc = withRect(doc, "e-cut", cutLayer.id);
    const skBase = createSketchFeature(["e-base"]);
    skBase.id = "sk-base";
    doc = addFeature(doc, skBase);
    const ex = createExtrudeFeature("sk-base", 20);
    ex.id = "ex";
    doc = addFeature(doc, ex);
    const skCut = createSketchFeature(["e-cut"]);
    skCut.id = "sk-cut";
    doc = addFeature(doc, skCut);
    const cut = createExtrudeFeature("sk-cut", 20, "none", 0, {
      op: "cut",
      targetFeatureId: "ex",
    });
    cut.id = "cut";
    doc = addFeature(doc, cut);

    const forest = buildLayerActionTree(doc);
    expect(forest.layers[0]!.children.map((n) => n.feature.id)).toEqual([
      "sk-base",
    ]);
    expect(
      forest.layers[0]!.children[0]!.children[0]!.children.map(
        (n) => n.feature.id,
      ),
    ).toEqual(["cut"]);
    expect(forest.layers[1]!.children.map((n) => n.feature.id)).toEqual([
      "sk-cut",
    ]);
  });

  it("puts a pipe with path entities under that layer; orphan solids stay unassigned", () => {
    let doc = createDefaultDocument("pipe");
    const layerId = doc.layers[0]!.id;
    doc = addEntity(doc, {
      id: "e-path",
      type: "line",
      layerId,
      start: { x: 0, y: 0 },
      end: { x: 10, y: 0 },
    });
    const pipe = createPipeFeature(["e-path"], 2);
    pipe.id = "pipe";
    doc = addFeature(doc, pipe);
    const bool = createBooleanFeature("fuse", "missing-a", "missing-b");
    bool.id = "bool";
    doc = addFeature(doc, bool);

    const forest = buildLayerActionTree(doc);
    expect(featureOwningLayerId(doc, "pipe")).toBe(layerId);
    expect(featureOwningLayerId(doc, "bool")).toBeUndefined();
    expect(forest.layers[0]!.children.map((n) => n.feature.id)).toEqual(["pipe"]);
    expect(forest.unassigned.map((n) => n.feature.id)).toEqual(["bool"]);
  });

  it("latest-first reverses siblings but keeps parent-before-child", () => {
    let doc = createDefaultDocument("order");
    const layerId = doc.layers[0]!.id;
    doc = withRect(doc, "e1", layerId);
    doc = withRect(doc, "e2", layerId);
    const sk1 = createSketchFeature(["e1"]);
    sk1.id = "sk1";
    doc = addFeature(doc, sk1);
    const ex1 = createExtrudeFeature("sk1", 5);
    ex1.id = "ex1";
    doc = addFeature(doc, ex1);
    const sk2 = createSketchFeature(["e2"]);
    sk2.id = "sk2";
    doc = addFeature(doc, sk2);

    const latest = buildLayerActionTreeLatestFirst(doc);
    expect(latest.layers[0]!.children.map((n) => n.feature.id)).toEqual([
      "sk2",
      "sk1",
    ]);
    expect(latest.layers[0]!.children[1]!.children[0]!.feature.id).toBe("ex1");
  });
});
