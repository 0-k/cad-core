import { describe, expect, it } from "vitest";
import { addEntity, createDefaultDocument } from "./document";
import { addFeature, createExtrudeFeature, createSketchFeature } from "./features";
import {
  DEFAULT_NEW_LAYER_RESULT,
  intentFromNewLayerDialog,
  restoreSelectionFilterAfterLayerCreatePick,
  selectionFilterForLayerCreatePick,
} from "./newLayerChoice";
import { hashFeatureSolid } from "../viewports/rebuildFeatures";

/** Same string as occtCustomPlane.test.ts / main 24ab138. */
const LEGACY_EXTRUDE_HASH =
  "ex:feat-ex:feat-sk:5:0:positive:5:top:0:none:0:0:R:0,0,10,20:";

function legacyHashDoc() {
  let doc = createDefaultDocument("legacy-hash");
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
  sketch.id = "feat-sk";
  doc = addFeature(doc, sketch);
  const extrude = createExtrudeFeature("feat-sk", 5, "none");
  extrude.id = "feat-ex";
  doc = addFeature(doc, extrude);
  return { doc, extrude };
}

describe("new-layer plane dialog intent", () => {
  it("cancel creates nothing", () => {
    expect(intentFromNewLayerDialog({ kind: "cancel" })).toEqual({
      action: "none",
    });
  });

  it("default selection is Top at offset 0 (Enter keeps today's flow)", () => {
    expect(DEFAULT_NEW_LAYER_RESULT).toEqual({
      kind: "principal",
      plane: "top",
      offsetMm: 0,
    });
    expect(intentFromNewLayerDialog(DEFAULT_NEW_LAYER_RESULT)).toEqual({
      action: "createPrincipal",
      plane: "top",
      offsetMm: 0,
    });
  });

  it("pick-face and 3-point choices do not create a layer yet", () => {
    expect(intentFromNewLayerDialog({ kind: "pickFace" })).toEqual({
      action: "pickFace",
    });
    expect(intentFromNewLayerDialog({ kind: "pickPoints" })).toEqual({
      action: "pickPoints",
    });
  });

  it("standard Top path leaves the legacy extrude hash unchanged", () => {
    const { doc, extrude } = legacyHashDoc();
    const before = hashFeatureSolid(doc, extrude);
    expect(before).toBe(LEGACY_EXTRUDE_HASH);
    const intent = intentFromNewLayerDialog(DEFAULT_NEW_LAYER_RESULT);
    expect(intent.action).toBe("createPrincipal");
    const next = {
      ...doc,
      layers: [
        ...doc.layers,
        {
          ...doc.layers[0]!,
          id: "layer-new",
          name: "Layer 2",
          plane: "top" as const,
          offsetZMm: 0,
        },
      ],
    };
    expect(hashFeatureSolid(next, extrude)).toBe(LEGACY_EXTRUDE_HASH);
  });
});

describe("layer-create pick selection filter", () => {
  it("Pick a face switches the filter to face", () => {
    expect(selectionFilterForLayerCreatePick("face", "body")).toBe("face");
    expect(selectionFilterForLayerCreatePick("face", "edge")).toBe("face");
  });

  it("3-point pick leaves the current filter", () => {
    expect(selectionFilterForLayerCreatePick("points", "body")).toBe("body");
    expect(selectionFilterForLayerCreatePick("points", "sketch")).toBe(
      "sketch",
    );
  });

  it("clearing Pick a face restores the filter from before the pick", () => {
    expect(
      restoreSelectionFilterAfterLayerCreatePick("face", "body", "face"),
    ).toBe("body");
    expect(
      restoreSelectionFilterAfterLayerCreatePick("face", "edge", "face"),
    ).toBe("edge");
  });

  it("clearing a 3-point pick does not rewrite the filter", () => {
    expect(
      restoreSelectionFilterAfterLayerCreatePick("points", "body", "sketch"),
    ).toBe("sketch");
    expect(
      restoreSelectionFilterAfterLayerCreatePick(null, "body", "face"),
    ).toBe("face");
  });
});
