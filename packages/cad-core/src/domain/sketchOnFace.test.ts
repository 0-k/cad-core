import { describe, expect, it } from "vitest";
import { addEntity, createDefaultDocument } from "./document";
import { addFeature, createExtrudeFeature, createSketchFeature } from "./features";
import { layerFrame, layerIsCustom } from "./layers";
import { migrateDocument } from "./migrate";
import { isValidFrame } from "./planeFrame";
import {
  beginSketchFromSelectedFace,
  createSketchLayerFromFace,
  selectedFaceHasSketchFrame,
  shouldBeginSketchOnFace,
} from "./sketchOnFace";

const FACE_FRAME = {
  origin: { x: 40, y: 0, z: 10 },
  u: { x: 0, y: 1, z: 0 },
  v: { x: 0, y: 0, z: 1 },
  n: { x: 1, y: 0, z: 0 },
};

describe("shouldBeginSketchOnFace", () => {
  it("is false without a selected face (standard XY/XZ/YZ sketching)", () => {
    expect(shouldBeginSketchOnFace(null, { planar: true, frame: FACE_FRAME })).toBe(
      false,
    );
    expect(shouldBeginSketchOnFace(undefined, { planar: true })).toBe(false);
  });

  it("is false when the selected face is not planar", () => {
    expect(
      shouldBeginSketchOnFace(
        { featureId: "ex", faceKey: "11" },
        { planar: false, frame: FACE_FRAME },
      ),
    ).toBe(false);
    expect(
      shouldBeginSketchOnFace({ featureId: "ex", faceKey: "11" }, null),
    ).toBe(false);
  });

  it("is true for a selected planar 3D face", () => {
    expect(
      shouldBeginSketchOnFace(
        { featureId: "ex", faceKey: "11" },
        { planar: true },
      ),
    ).toBe(true);
  });
});

describe("createSketchLayerFromFace", () => {
  it("adds a custom sketch layer aligned to the face origin, normal, and axes", () => {
    const doc = createDefaultDocument("on-face");
    const before = doc.layers.length;
    const { doc: next, layer } = createSketchLayerFromFace(doc, FACE_FRAME);
    expect(next.layers).toHaveLength(before + 1);
    expect(layer.plane).toBe("custom");
    expect(layer.name).toBe("Face 1");
    expect(layer.frame).toEqual(FACE_FRAME);
    expect(isValidFrame(layer.frame)).toBe(true);
    expect(layerIsCustom(next, layer.id)).toBe(true);
    const world = layerFrame(next, layer.id);
    expect(world.origin).toEqual(FACE_FRAME.origin);
    expect(world.n).toEqual(FACE_FRAME.n);
    expect(world.u).toEqual(FACE_FRAME.u);
    expect(world.v).toEqual(FACE_FRAME.v);
    expect(doc.layers).toHaveLength(before);
  });

  it("increments Face N names and accepts an explicit name", () => {
    let doc = createDefaultDocument("names");
    const a = createSketchLayerFromFace(doc, FACE_FRAME);
    doc = a.doc;
    const b = createSketchLayerFromFace(doc, FACE_FRAME);
    expect(b.layer.name).toBe("Face 2");
    const named = createSketchLayerFromFace(b.doc, FACE_FRAME, "Lid");
    expect(named.layer.name).toBe("Lid");
  });

  it("survives migrateDocument so saved drawings keep the face plane", () => {
    const { doc, layer } = createSketchLayerFromFace(
      createDefaultDocument("save"),
      FACE_FRAME,
    );
    const reloaded = migrateDocument(JSON.parse(JSON.stringify(doc)));
    const found = reloaded.layers.find((l) => l.id === layer.id);
    expect(found?.plane).toBe("custom");
    expect(found?.frame).toEqual(FACE_FRAME);
  });

  it("does not disturb existing standard-plane sketches", () => {
    let doc = createDefaultDocument("legacy");
    const layerId = doc.layers[0]!.id;
    doc = addEntity(doc, {
      id: "e-rect",
      type: "rect",
      layerId,
      origin: { x: 0, y: 0 },
      width: 10,
      height: 20,
    });
    const sketch = createSketchFeature(["e-rect"]);
    sketch.id = "sk";
    doc = addFeature(doc, sketch);
    const extrude = createExtrudeFeature("sk", 5);
    extrude.id = "ex";
    doc = addFeature(doc, extrude);

    const { doc: next } = createSketchLayerFromFace(doc, FACE_FRAME);
    expect(next.layers[0]!.plane).toBe("top");
    expect(next.layers[0]!.frame).toBeUndefined();
    expect(next.features?.sk).toEqual(doc.features?.sk);
    expect(next.features?.ex).toEqual(doc.features?.ex);
    expect(next.entities["e-rect"]?.layerId).toBe(layerId);
  });
});

describe("beginSketchFromSelectedFace", () => {
  it("creates a face layer when the selected planar face already has a frame", () => {
    const doc = createDefaultDocument("begin");
    const result = beginSketchFromSelectedFace(
      doc,
      { featureId: "ex", faceKey: "11" },
      { planar: true, frame: FACE_FRAME },
    );
    expect(result.action).toBe("createLayer");
    if (result.action !== "createLayer") return;
    expect(result.layer.plane).toBe("custom");
    expect(result.doc.layers).toHaveLength(2);
    expect(selectedFaceHasSketchFrame({ planar: true, frame: FACE_FRAME })).toBe(
      true,
    );
  });

  it("waits for OCCT when the face is planar but the frame is not ready", () => {
    const result = beginSketchFromSelectedFace(
      createDefaultDocument("pending"),
      { featureId: "ex", faceKey: "11" },
      { planar: true },
    );
    expect(result).toEqual({ action: "pendingOcct" });
    expect(selectedFaceHasSketchFrame({ planar: true })).toBe(false);
  });

  it("falls back to the active standard plane with no document change", () => {
    const doc = createDefaultDocument("xy");
    const result = beginSketchFromSelectedFace(doc, null, null);
    expect(result).toEqual({ action: "plain2d" });
  });
});
