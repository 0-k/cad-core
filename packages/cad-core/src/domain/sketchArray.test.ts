import { describe, expect, it } from "vitest";
import { addEntity, createDefaultDocument } from "./document";
import { addFeature, createExtrudeFeature, createSketchFeature } from "./features";
import { hashFeatureSolid } from "../viewports/rebuildFeatures";
import {
  SKETCH_ARRAY_MAX_INSTANCES,
  applyExtrudeArrayKind,
  sketchArrayCount,
  sketchArrayHashKey,
  sketchArrayLimitError,
  sketchArrayPlacements,
} from "./sketchArray";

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

describe("sketchArray", () => {
  it("linear 20×10 placements: seed at origin, last at (19·su, 9·sv)", () => {
    const array = {
      kind: "linear" as const,
      countU: 20,
      countV: 10,
      spacingU: 20,
      spacingV: 30,
    };
    expect(sketchArrayCount(array)).toBe(200);
    const p = sketchArrayPlacements(array);
    expect(p).toHaveLength(200);
    expect(p[0]).toEqual({ du: 0, dv: 0, angleRad: 0 });
    expect(p[1]).toEqual({ du: 20, dv: 0, angleRad: 0 });
    expect(p[19]).toEqual({ du: 19 * 20, dv: 0, angleRad: 0 });
    expect(p[20]).toEqual({ du: 0, dv: 30, angleRad: 0 });
    expect(p[199]).toEqual({ du: 19 * 20, dv: 9 * 30, angleRad: 0 });
    expect(sketchArrayLimitError(array)).toBeNull();
    expect(sketchArrayHashKey(array)).toBe("lin:20x10:20:30");
  });

  it("circular 8 over 360°: equal 45° steps, no duplicate of the seed", () => {
    const array = {
      kind: "circular" as const,
      count: 8,
      angleDeg: 360,
      centerU: 200,
      centerV: 150,
    };
    expect(sketchArrayCount(array)).toBe(8);
    const p = sketchArrayPlacements(array);
    expect(p).toHaveLength(8);
    expect(p[0]!.angleRad).toBeCloseTo(0, 10);
    expect(p[1]!.angleRad).toBeCloseTo(Math.PI / 4, 10);
    expect(p[7]!.angleRad).toBeCloseTo((7 * Math.PI) / 4, 10);
    for (const q of p) {
      expect(q.du).toBe(0);
      expect(q.dv).toBe(0);
    }
    expect(sketchArrayHashKey(array)).toBe("cir:8:360:200,150");
  });

  it("1×1 linear is a single identity instance", () => {
    const p = sketchArrayPlacements({
      kind: "linear",
      countU: 1,
      countV: 1,
      spacingU: 99,
      spacingV: 99,
    });
    expect(p).toEqual([{ du: 0, dv: 0, angleRad: 0 }]);
  });

  it("1D linear (Y count 1 or omitted) omits Y from the hash", () => {
    expect(
      sketchArrayHashKey({
        kind: "linear",
        countU: 5,
        spacingU: 20,
      }),
    ).toBe("lin:5:20");
    expect(
      sketchArrayHashKey({
        kind: "linear",
        countU: 5,
        countV: 1,
        spacingU: 20,
        spacingV: 99,
      }),
    ).toBe("lin:5:20");
    expect(
      sketchArrayPlacements({
        kind: "linear",
        countU: 5,
        spacingU: 20,
      }),
    ).toHaveLength(5);
  });

  it("caps total instances at 2000 with a clear error", () => {
    const over = {
      kind: "linear" as const,
      countU: 50,
      countV: 50,
      spacingU: 10,
      spacingV: 10,
    };
    expect(sketchArrayCount(over)).toBe(2500);
    expect(sketchArrayLimitError(over)).toBe(
      `Array has 2500 instances (max ${SKETCH_ARRAY_MAX_INSTANCES})`,
    );
    expect(
      sketchArrayLimitError({
        kind: "linear",
        countU: 40,
        countV: 50,
        spacingU: 1,
        spacingV: 1,
      }),
    ).toBeNull();
  });

  it("linear array on a rings extrude switches to regions and keeps Y count", () => {
    const rings = createExtrudeFeature("sk", 10, "none");
    expect(rings.profileMode).toBeUndefined();
    const next = applyExtrudeArrayKind(rings, "linear");
    expect(next.profileMode).toBe("regions");
    expect(next.array).toMatchObject({
      kind: "linear",
      countU: 2,
      countV: 2,
      spacingU: 20,
      spacingV: 20,
    });
    expect(applyExtrudeArrayKind(next, "off").array).toBeUndefined();
    expect(applyExtrudeArrayKind(next, "off").profileMode).toBeUndefined();
  });

  it("legacy rings extrude: enable array then disable restores original hash", () => {
    const { doc, extrude } = legacyHashDoc();
    const original = hashFeatureSolid(doc, extrude);
    expect(original).toBe(LEGACY_EXTRUDE_HASH);
    const on = applyExtrudeArrayKind(extrude, "linear");
    expect(on.profileMode).toBe("regions");
    expect(hashFeatureSolid(doc, on)).not.toBe(original);
    const off = applyExtrudeArrayKind(on, "off");
    expect(off.array).toBeUndefined();
    expect(off.profileMode).toBeUndefined();
    expect(hashFeatureSolid(doc, off)).toBe(original);
  });

  it("turning array off keeps regions when the extrude was already regions", () => {
    const regions = createExtrudeFeature("sk", 10, "none", 0, {
      profileMode: "regions",
    });
    const off = applyExtrudeArrayKind(
      applyExtrudeArrayKind(regions, "linear"),
      "off",
    );
    expect(off.array).toBeUndefined();
    expect(off.profileMode).toBe("regions");
  });

  it("turning array off keeps regions when join/cut/flip/through-all is set", () => {
    const rings = createExtrudeFeature("sk", 10, "none");
    const withArray = applyExtrudeArrayKind(rings, "linear");
    const cut = {
      ...withArray,
      op: "cut" as const,
      targetFeatureId: "body-1",
    };
    const off = applyExtrudeArrayKind(cut, "off");
    expect(off.array).toBeUndefined();
    expect(off.profileMode).toBe("regions");
  });

  it("1D hash is unchanged when Y count stays 1", () => {
    const rings = createExtrudeFeature("sk", 10, "none");
    const oneD = applyExtrudeArrayKind(rings, "linear");
    oneD.array = {
      kind: "linear",
      countU: 5,
      countV: 1,
      spacingU: 20,
      spacingV: 99,
    };
    expect(sketchArrayHashKey(oneD.array)).toBe("lin:5:20");
  });
});
