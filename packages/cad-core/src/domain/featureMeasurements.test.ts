import { describe, expect, it } from "vitest";
import {
  applyFeatureMeasurement,
  bboxMeasurements,
  formatFeatureCalloutText,
  measurementsForBodies,
  measurementsForFeature,
  type BodyBounds,
} from "./featureMeasurements";
import {
  createChamferFeature,
  createExtrudeFeature,
  createFilletFeature,
  createHoleFeature,
  createPatternFeature,
  createRevolveFeature,
} from "./features";
import { parseFieldInput } from "./entityEdit";

const box: BodyBounds = {
  featureId: "feat",
  min: { x: 0, y: 0, z: 0 },
  max: { x: 20, y: 10, z: 8 },
};

describe("measurementsForFeature", () => {
  it("extracts extrude depth plus bounding box L×W×H", () => {
    const f = createExtrudeFeature("sk", 16);
    const ms = measurementsForFeature(f, { ...box, featureId: f.id });
    expect(ms.find((m) => m.fieldId === "depthMm")).toMatchObject({
      value: 16,
      kind: "length",
      editable: true,
    });
    expect(ms.filter((m) => m.fieldId.startsWith("bbox")).map((m) => m.fieldId)).toEqual(
      ["bboxX", "bboxY", "bboxZ"],
    );
    expect(ms.find((m) => m.fieldId === "bboxX")?.value).toBe(20);
    expect(ms.find((m) => m.fieldId === "bboxY")?.value).toBe(10);
    expect(ms.find((m) => m.fieldId === "bboxZ")?.value).toBe(8);
  });

  it("extracts revolve angle, fillet radius, chamfer distance", () => {
    expect(
      measurementsForFeature(createRevolveFeature("sk", 270)).find(
        (m) => m.fieldId === "angleDeg",
      ),
    ).toMatchObject({ value: 270, kind: "angle" });
    expect(
      measurementsForFeature(createFilletFeature("src", 1.5)).find(
        (m) => m.fieldId === "radiusMm",
      )?.value,
    ).toBe(1.5);
    expect(
      measurementsForFeature(createChamferFeature("src", 2)).find(
        (m) => m.fieldId === "distanceMm",
      )?.value,
    ).toBe(2);
  });

  it("extracts hole diameter and depth", () => {
    const f = createHoleFeature("src", 6, 12);
    const ms = measurementsForFeature(f);
    expect(ms.find((m) => m.fieldId === "diameterMm")?.value).toBe(6);
    expect(ms.find((m) => m.fieldId === "depthMm")?.value).toBe(12);
  });

  it("extracts linear pattern spacings", () => {
    const f = createPatternFeature("src", 3, 2, 12, 8);
    const ms = measurementsForFeature(f);
    expect(ms.find((m) => m.fieldId === "spacingXMm")?.value).toBe(12);
    expect(ms.find((m) => m.fieldId === "spacingYMm")?.value).toBe(8);
  });

  it("treats parameter-bound fields as read-only", () => {
    const f = createExtrudeFeature("sk", 10);
    f.depthParamId = "p-depth";
    const ms = measurementsForFeature(f);
    expect(ms.find((m) => m.fieldId === "depthMm")?.editable).toBe(false);
  });

  it("can mark every callout read-only for hover", () => {
    const f = createExtrudeFeature("sk", 10);
    expect(measurementsForFeature(f, box, false).every((m) => !m.editable)).toBe(
      true,
    );
  });
});

describe("measurementsForBodies", () => {
  it("shows feature params for a single body", () => {
    const f = createFilletFeature("src", 3);
    const ms = measurementsForBodies([f], [{ ...box, featureId: f.id }]);
    expect(ms.some((m) => m.fieldId === "radiusMm")).toBe(true);
  });

  it("collapses several bodies to a combined bounding box", () => {
    const a = createExtrudeFeature("sk", 10);
    const b = createFilletFeature(a.id, 1);
    const ms = measurementsForBodies(
      [a, b],
      [
        { featureId: a.id, min: { x: 0, y: 0, z: 0 }, max: { x: 10, y: 10, z: 4 } },
        { featureId: b.id, min: { x: 8, y: 0, z: 0 }, max: { x: 20, y: 6, z: 4 } },
      ],
    );
    expect(ms.every((m) => m.fieldId.startsWith("bbox"))).toBe(true);
    expect(ms.find((m) => m.fieldId === "bboxX")?.value).toBe(20);
    expect(ms.every((m) => m.editable === false)).toBe(true);
  });
});

describe("bboxMeasurements", () => {
  it("skips degenerate axes", () => {
    const ms = bboxMeasurements({
      featureId: "f",
      min: { x: 0, y: 0, z: 0 },
      max: { x: 5, y: 0, z: 2 },
    });
    expect(ms.map((m) => m.fieldId)).toEqual(["bboxX", "bboxZ"]);
  });
});

describe("applyFeatureMeasurement", () => {
  it("updates extrude depth, fillet radius, chamfer distance, revolve angle", () => {
    const ex = createExtrudeFeature("sk", 10);
    expect(applyFeatureMeasurement(ex, "depthMm", 22)).toMatchObject({
      depthMm: 22,
    });
    expect(
      applyFeatureMeasurement(createFilletFeature("s", 1), "radiusMm", 4),
    ).toMatchObject({ radiusMm: 4 });
    expect(
      applyFeatureMeasurement(createChamferFeature("s", 1), "distanceMm", 2.5),
    ).toMatchObject({ distanceMm: 2.5 });
    expect(
      applyFeatureMeasurement(createRevolveFeature("sk", 90), "angleDeg", 180),
    ).toMatchObject({ angleDeg: 180 });
  });

  it("updates hole diameter and depth", () => {
    const h = createHoleFeature("s", 4, 10);
    expect(applyFeatureMeasurement(h, "diameterMm", 8)).toMatchObject({
      diameterMm: 8,
    });
    expect(applyFeatureMeasurement(h, "depthMm", 15)).toMatchObject({
      depthMm: 15,
    });
  });

  it("rejects non-positive, out-of-range, bbox, and bound parameters", () => {
    const ex = createExtrudeFeature("sk", 10);
    expect(applyFeatureMeasurement(ex, "depthMm", 0)).toBeNull();
    expect(applyFeatureMeasurement(ex, "depthMm", -3)).toBeNull();
    expect(applyFeatureMeasurement(ex, "bboxX", 12)).toBeNull();
    expect(
      applyFeatureMeasurement(createRevolveFeature("sk", 90), "angleDeg", 0),
    ).toBeNull();
    expect(
      applyFeatureMeasurement(createRevolveFeature("sk", 90), "angleDeg", 400),
    ).toBeNull();
    const bound = createExtrudeFeature("sk", 10);
    bound.depthParamId = "p";
    expect(applyFeatureMeasurement(bound, "depthMm", 20)).toBeNull();
  });

  it("parses a unit suffix then applies", () => {
    const mm = parseFieldInput("2 cm", "length", "mm");
    expect(mm).toBe(20);
    expect(
      applyFeatureMeasurement(createExtrudeFeature("sk", 10), "depthMm", mm!),
    ).toMatchObject({ depthMm: 20 });
  });
});

describe("formatFeatureCalloutText", () => {
  it("formats length in document units and angles in degrees", () => {
    expect(formatFeatureCalloutText(16, "length", "mm")).toBe("16.00 mm");
    expect(formatFeatureCalloutText(90, "angle", "mm")).toBe("90.0°");
    expect(formatFeatureCalloutText(6, "length", "mm", "Diameter")).toBe(
      "Ø 6.00 mm",
    );
    expect(formatFeatureCalloutText(1.5, "length", "mm", "Radius")).toBe(
      "R 1.50 mm",
    );
  });
});
