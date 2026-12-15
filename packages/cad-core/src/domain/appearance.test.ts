import { describe, expect, it } from "vitest";
import { addEntity, createDefaultDocument } from "./document";
import { addFeature, createExtrudeFeature, createSketchFeature } from "./features";
import { documentToJson, parseDocumentJson } from "../io/json";
import { hashFeatureSolid } from "../viewports/rebuildFeatures";
import {
  DEFAULT_BODY_COLOR,
  appearanceFaceKey,
  bodyColorOf,
  documentHasCustomColors,
  faceColorOf,
  knownFaceKeysFromGroups,
  normalizeCssHex,
  applySceneAppearance,
  resetAppearanceColor,
  resolveFaceDisplayColor,
  setBodyColor,
  setFaceColor,
} from "./appearance";

/** Recorded on main 5331ef2 (legacy extrude, no new fields). */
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

describe("body / face appearance", () => {
  it("normalizes #rgb and #rrggbb, rejects junk", () => {
    expect(normalizeCssHex("#AbC")).toBe("#aabbcc");
    expect(normalizeCssHex(" #FF0000 ")).toBe("#ff0000");
    expect(normalizeCssHex("red")).toBeNull();
    expect(normalizeCssHex("")).toBeNull();
    expect(normalizeCssHex("#12")).toBeNull();
  });

  it("face color overrides body color overrides the default", () => {
    const { doc: base } = legacyHashDoc();
    const withBody = setBodyColor(base, "feat-ex", "#112233");
    expect(bodyColorOf(withBody, "feat-ex")).toBe("#112233");
    expect(resolveFaceDisplayColor(withBody, "feat-ex", "42")).toBe("#112233");
    expect(resolveFaceDisplayColor(base, "feat-ex", "42")).toBe(
      DEFAULT_BODY_COLOR,
    );
    const withFace = setFaceColor(withBody, "feat-ex", "42", "#ff0000");
    expect(faceColorOf(withFace, "feat-ex", "42")).toBe("#ff0000");
    expect(resolveFaceDisplayColor(withFace, "feat-ex", "42")).toBe("#ff0000");
    expect(resolveFaceDisplayColor(withFace, "feat-ex", "99")).toBe("#112233");
  });

  it("persists through JSON save/load; legacy docs stay color-free", () => {
    const { doc: base } = legacyHashDoc();
    expect(base.appearance).toBeUndefined();
    const colored = setFaceColor(
      setBodyColor(base, "feat-ex", "#336699"),
      "feat-ex",
      "7",
      "#cc3300",
    );
    const json = documentToJson(colored);
    expect(json).toContain('"appearance"');
    expect(json).toContain(appearanceFaceKey("feat-ex", "7"));
    const loaded = parseDocumentJson(json);
    expect(bodyColorOf(loaded, "feat-ex")).toBe("#336699");
    expect(faceColorOf(loaded, "feat-ex", "7")).toBe("#cc3300");
    expect(documentHasCustomColors(loaded)).toBe(true);

    const legacy = parseDocumentJson(documentToJson(base));
    expect(legacy.appearance).toBeUndefined();
    expect(documentHasCustomColors(legacy)).toBe(false);
  });

  it("does not change the geometry hash when colors are set", () => {
    const { doc, extrude } = legacyHashDoc();
    expect(hashFeatureSolid(doc, extrude)).toBe(LEGACY_EXTRUDE_HASH);
    const colored = setFaceColor(
      setBodyColor(doc, extrude.id, "#ff00aa"),
      extrude.id,
      "111",
      "#00ffaa",
    );
    expect(hashFeatureSolid(colored, extrude)).toBe(LEGACY_EXTRUDE_HASH);
    expect(hashFeatureSolid(colored, colored.features![extrude.id]!)).toBe(
      LEGACY_EXTRUDE_HASH,
    );
  });

  it("unresolved face refs fall back to the body color without errors", () => {
    const { doc: base } = legacyHashDoc();
    const colored = setFaceColor(
      setBodyColor(base, "feat-ex", "#224466"),
      "feat-ex",
      "gone",
      "#ff0000",
    );
    const known = knownFaceKeysFromGroups(
      Int32Array.from([0, 2, 11, 2, 2, 22]),
    );
    expect(known.has("11")).toBe(true);
    expect(known.has("gone")).toBe(false);
    expect(
      resolveFaceDisplayColor(colored, "feat-ex", "gone", known),
    ).toBe("#224466");
    expect(
      resolveFaceDisplayColor(colored, "feat-ex", "11", known),
    ).toBe("#224466");
    expect(faceColorOf(colored, "feat-ex", "gone")).toBe("#ff0000");
  });

  it("reset drops the face override first, then the body", () => {
    const { doc: base } = legacyHashDoc();
    const colored = setFaceColor(
      setBodyColor(base, "feat-ex", "#111111"),
      "feat-ex",
      "5",
      "#eeeeee",
    );
    const afterFace = resetAppearanceColor(colored, "feat-ex", "5");
    expect(faceColorOf(afterFace, "feat-ex", "5")).toBeUndefined();
    expect(bodyColorOf(afterFace, "feat-ex")).toBe("#111111");
    const afterBody = resetAppearanceColor(afterFace, "feat-ex", "5");
    expect(bodyColorOf(afterBody, "feat-ex")).toBeUndefined();
    expect(afterBody.appearance).toBeUndefined();
  });

  it("batch-sets body and face colors in one document update without changing hashes", () => {
    const { doc, extrude } = legacyHashDoc();
    const before = hashFeatureSolid(doc, extrude);
    const colored = applySceneAppearance(
      doc,
      [
        { kind: "body", featureId: "feat-ex" },
        { kind: "face", featureId: "feat-ex", faceKey: "11" },
      ],
      "#336699",
    );
    expect(bodyColorOf(colored, "feat-ex")).toBe("#336699");
    expect(faceColorOf(colored, "feat-ex", "11")).toBe("#336699");
    expect(hashFeatureSolid(colored, extrude)).toBe(before);
    const reset = applySceneAppearance(
      colored,
      [
        { kind: "face", featureId: "feat-ex", faceKey: "11" },
        { kind: "body", featureId: "feat-ex" },
      ],
      null,
    );
    expect(faceColorOf(reset, "feat-ex", "11")).toBeUndefined();
    expect(bodyColorOf(reset, "feat-ex")).toBeUndefined();
    expect(reset.appearance).toBeUndefined();
    expect(hashFeatureSolid(reset, extrude)).toBe(before);
  });
});
