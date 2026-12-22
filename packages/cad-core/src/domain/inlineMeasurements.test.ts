import { describe, expect, it } from "vitest";
import type { CadEntity } from "./types";
import {
  applyArcSweep,
  applyInlineMeasurement,
  applyPolylineSegmentLength,
  bulgeSegmentLength,
  formatCalloutText,
  measurementsForEntity,
  measurementsForSelection,
} from "./inlineMeasurements";
import { parseFieldInput } from "./entityEdit";

const line = (): CadEntity => ({
  id: "l1",
  type: "line",
  layerId: "ly",
  start: { x: 0, y: 0 },
  end: { x: 10, y: 0 },
});

const rect = (): CadEntity => ({
  id: "r1",
  type: "rect",
  layerId: "ly",
  origin: { x: 0, y: 0 },
  width: 20,
  height: 10,
});

const circle = (): CadEntity => ({
  id: "c1",
  type: "circle",
  layerId: "ly",
  center: { x: 5, y: 5 },
  radius: 4,
});

const ellipse = (): CadEntity => ({
  id: "e1",
  type: "ellipse",
  layerId: "ly",
  center: { x: 0, y: 0 },
  radiusX: 8,
  radiusY: 3,
});

const pill = (): CadEntity => ({
  id: "p1",
  type: "pill",
  layerId: "ly",
  origin: { x: 0, y: 0 },
  width: 40,
  height: 10,
});

const arc = (): CadEntity => ({
  id: "a1",
  type: "arc",
  layerId: "ly",
  center: { x: 0, y: 0 },
  radius: 10,
  startAngle: 0,
  endAngle: Math.PI / 2,
  ccw: true,
});

const dim = (): CadEntity => ({
  id: "d1",
  type: "dimension",
  layerId: "ly",
  from: { x: 0, y: 0 },
  to: { x: 15, y: 0 },
  offset: 10,
});

const poly = (): CadEntity => ({
  id: "pl1",
  type: "polyline",
  layerId: "ly",
  closed: false,
  vertices: [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 6 },
  ],
});

describe("measurementsForEntity", () => {
  it("extracts line length next to the segment", () => {
    const ms = measurementsForEntity(line());
    expect(ms.map((m) => m.fieldId)).toEqual(["length"]);
    expect(ms[0]!.value).toBeCloseTo(10);
    expect(ms[0]!.editable).toBe(true);
    expect(ms[0]!.at.y).toBeGreaterThan(0);
  });

  it("extracts rect width and height outside the box", () => {
    const ms = measurementsForEntity(rect());
    expect(ms.map((m) => m.fieldId)).toEqual(["width", "height"]);
    expect(ms.find((m) => m.fieldId === "width")?.value).toBe(20);
    expect(ms.find((m) => m.fieldId === "height")?.value).toBe(10);
    expect(ms.find((m) => m.fieldId === "width")!.at.y).toBeGreaterThan(10);
    expect(ms.find((m) => m.fieldId === "height")!.at.x).toBeGreaterThan(20);
  });

  it("extracts circle diameter and radius outside the rim", () => {
    const ms = measurementsForEntity(circle());
    expect(ms.map((m) => m.fieldId)).toEqual(["diameter", "radius"]);
    expect(ms.find((m) => m.fieldId === "diameter")?.value).toBe(8);
    expect(ms.find((m) => m.fieldId === "radius")?.value).toBe(4);
    expect(ms.find((m) => m.fieldId === "radius")!.at.x).toBeGreaterThan(9);
    expect(ms.find((m) => m.fieldId === "diameter")!.at.y).toBeGreaterThan(9);
  });

  it("extracts ellipse radii", () => {
    const ms = measurementsForEntity(ellipse());
    expect(ms.map((m) => m.fieldId)).toEqual(["radiusX", "radiusY"]);
    expect(ms.find((m) => m.fieldId === "radiusX")?.value).toBe(8);
  });

  it("extracts pill length and slot", () => {
    const ms = measurementsForEntity(pill());
    expect(ms.map((m) => m.fieldId)).toEqual(["length", "slot"]);
    expect(ms.find((m) => m.fieldId === "length")?.value).toBe(40);
    expect(ms.find((m) => m.fieldId === "slot")?.value).toBe(10);
  });

  it("extracts arc radius and sweep", () => {
    const ms = measurementsForEntity(arc());
    expect(ms.map((m) => m.fieldId)).toEqual(["radius", "sweep"]);
    expect(ms.find((m) => m.fieldId === "radius")?.value).toBe(10);
    expect(ms.find((m) => m.fieldId === "sweep")?.value).toBeCloseTo(90);
    expect(ms.find((m) => m.fieldId === "sweep")?.kind).toBe("angle");
  });

  it("extracts dimension length", () => {
    const ms = measurementsForEntity(dim());
    expect(ms[0]).toMatchObject({ fieldId: "length", value: 15 });
  });

  it("extracts polyline segment lengths", () => {
    const ms = measurementsForEntity(poly());
    expect(ms.map((m) => m.fieldId)).toEqual(["seg0", "seg1"]);
    expect(ms[0]!.value).toBeCloseTo(10);
    expect(ms[1]!.value).toBeCloseTo(6);
  });

  it("can mark callouts read-only (hover)", () => {
    const ms = measurementsForEntity(line(), false);
    expect(ms.every((m) => m.editable === false)).toBe(true);
  });
});

describe("measurementsForSelection", () => {
  it("uses the entity callouts for a single selection", () => {
    const ms = measurementsForSelection([rect()]);
    expect(ms.map((m) => m.fieldId)).toEqual(["width", "height"]);
    expect(ms.every((m) => m.editable)).toBe(true);
  });

  it("collapses multi-selection to a combined bounding box", () => {
    const ms = measurementsForSelection([line(), rect()]);
    expect(ms.map((m) => m.fieldId)).toEqual(["bboxWidth", "bboxHeight"]);
    expect(ms.every((m) => m.editable === false)).toBe(true);
    expect(ms.find((m) => m.fieldId === "bboxWidth")?.value).toBe(20);
    expect(ms.find((m) => m.fieldId === "bboxHeight")?.value).toBe(10);
  });
});

describe("applyInlineMeasurement", () => {
  it("commits line length through the existing entity-edit path", () => {
    const next = applyInlineMeasurement(line(), "length", 25);
    expect(next).toMatchObject({
      type: "line",
      start: { x: 0, y: 0 },
      end: { x: 25, y: 0 },
    });
  });

  it("commits circle diameter", () => {
    expect(applyInlineMeasurement(circle(), "diameter", 10)).toMatchObject({
      radius: 5,
    });
  });

  it("commits rect width and height", () => {
    expect(applyInlineMeasurement(rect(), "width", 8)).toMatchObject({
      width: 8,
    });
    expect(applyInlineMeasurement(rect(), "height", 0)).toBeNull();
  });

  it("commits arc sweep keeping the start angle", () => {
    const next = applyArcSweep(arc() as Extract<CadEntity, { type: "arc" }>, 180);
    expect(next && next.type === "arc" ? next.endAngle : null).toBeCloseTo(
      Math.PI,
    );
    expect(applyInlineMeasurement(arc(), "sweep", 45)).toMatchObject({
      type: "arc",
    });
    expect(applyInlineMeasurement(arc(), "sweep", 0)).toBeNull();
    expect(applyInlineMeasurement(arc(), "sweep", 400)).toBeNull();
  });

  it("commits a polyline segment length from the start vertex", () => {
    const p = poly() as Extract<CadEntity, { type: "polyline" }>;
    const next = applyPolylineSegmentLength(p, 0, 20);
    expect(next?.vertices[1]).toMatchObject({ x: 20, y: 0 });
    expect(applyInlineMeasurement(p, "seg1", 12)?.type).toBe("polyline");
    expect(applyInlineMeasurement(p, "seg0", 0)).toBeNull();
  });

  it("rejects non-positive lengths and bbox fields", () => {
    expect(applyInlineMeasurement(line(), "length", 0)).toBeNull();
    expect(applyInlineMeasurement(line(), "length", -4)).toBeNull();
    expect(applyInlineMeasurement(rect(), "bboxWidth", 12)).toBeNull();
  });

  it("parses document units then applies", () => {
    const mm = parseFieldInput("2.5 cm", "length", "mm");
    expect(mm).toBe(25);
    expect(applyInlineMeasurement(line(), "length", mm!)).toMatchObject({
      end: { x: 25, y: 0 },
    });
  });
});

describe("formatCalloutText", () => {
  it("appends the document unit or degree sign", () => {
    expect(formatCalloutText(25, "length", "mm")).toBe("25.00 mm");
    expect(formatCalloutText(25, "length", "cm")).toBe("2.50 cm");
    expect(formatCalloutText(90, "angle", "mm")).toBe("90.0°");
    expect(formatCalloutText(30, "length", "mm", "Diameter")).toBe("Ø 30.00 mm");
    expect(formatCalloutText(15, "length", "mm", "Radius")).toBe("R 15.00 mm");
    expect(formatCalloutText(90, "angle", "mm", "Sweep")).toBe("∠90.0°");
  });
});

describe("bulgeSegmentLength", () => {
  it("returns chord length when bulge is zero", () => {
    expect(
      bulgeSegmentLength({ x: 0, y: 0 }, { x: 10, y: 0 }, 0),
    ).toBeCloseTo(10);
  });

  it("returns semicircle length for bulge 1", () => {
    const len = bulgeSegmentLength({ x: 0, y: 0 }, { x: 10, y: 0 }, 1);
    expect(len).toBeCloseTo((Math.PI * 5), 5);
  });
});
