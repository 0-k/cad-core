import { describe, expect, it } from "vitest";
import {
  applyEntityField,
  applyHandleDrag,
  fieldsForEntity,
  formatFieldValue,
  handlesForEntity,
  hitHandle,
  parseFieldInput,
  resizeAabbCorner,
  resizeAabbEdge,
  setLineLength,
} from "./entityEdit";
import type { CadEntity } from "./types";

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

const spline = (): CadEntity => ({
  id: "s1",
  type: "spline",
  layerId: "ly",
  controlPoints: [
    { x: 0, y: 0 },
    { x: 10, y: 5 },
    { x: 20, y: 0 },
  ],
});

const poly = (): CadEntity => ({
  id: "pl1",
  type: "polyline",
  layerId: "ly",
  closed: true,
  vertices: [
    { x: 0, y: 0, bulge: 0.5 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
  ],
});

describe("parseFieldInput", () => {
  it("parses a bare number in the document unit", () => {
    expect(parseFieldInput("25", "length", "mm")).toBe(25);
    expect(parseFieldInput("2.5", "length", "cm")).toBe(25);
    expect(parseFieldInput("0.025", "length", "m")).toBe(25);
  });

  it("lets a unit suffix override the document unit", () => {
    expect(parseFieldInput("1cm", "length", "mm")).toBe(10);
    expect(parseFieldInput("1 cm", "length", "mm")).toBe(10);
    expect(parseFieldInput("0.01 m", "length", "mm")).toBe(10);
    expect(parseFieldInput("10mm", "length", "cm")).toBe(10);
  });

  it("accepts commas as decimals and trims whitespace", () => {
    expect(parseFieldInput("  12,5  ", "length", "mm")).toBe(12.5);
  });

  it("rejects non-numeric, empty, and non-positive lengths", () => {
    expect(parseFieldInput("", "length", "mm")).toBeNull();
    expect(parseFieldInput("abc", "length", "mm")).toBeNull();
    expect(parseFieldInput("0", "length", "mm")).toBeNull();
    expect(parseFieldInput("-4", "length", "mm")).toBeNull();
    expect(parseFieldInput("10px", "length", "mm")).toBeNull();
  });

  it("allows zero and negative for signed coordinates", () => {
    expect(parseFieldInput("0", "signed", "mm")).toBe(0);
    expect(parseFieldInput("-12.5", "signed", "mm")).toBe(-12.5);
    expect(parseFieldInput("-1cm", "signed", "mm")).toBe(-10);
  });

  it("parses angles in degrees without unit conversion", () => {
    expect(parseFieldInput("90", "angle", "cm")).toBe(90);
    expect(parseFieldInput("-45.5", "angle", "mm")).toBe(-45.5);
    expect(parseFieldInput("nope", "angle", "mm")).toBeNull();
  });

  it("formats values back for the inspector", () => {
    expect(formatFieldValue(25, "length", "mm")).toBe("25.00");
    expect(formatFieldValue(25, "length", "cm")).toBe("2.50");
    expect(formatFieldValue(90, "angle", "mm")).toBe("90.0");
    expect(formatFieldValue(0, "raw", "mm")).toBe("0");
  });
});

describe("geometry update math", () => {
  it("scales a line from the start point", () => {
    const next = setLineLength({ x: 0, y: 0 }, { x: 10, y: 0 }, 25);
    expect(next).toEqual({ start: { x: 0, y: 0 }, end: { x: 25, y: 0 } });
    expect(setLineLength({ x: 0, y: 0 }, { x: 10, y: 0 }, 0)).toBeNull();
    expect(setLineLength({ x: 0, y: 0 }, { x: 10, y: 0 }, -5)).toBeNull();
  });

  it("resizes a rect from a corner keeping the opposite corner", () => {
    const next = resizeAabbCorner({ x: 0, y: 0 }, 20, 10, 2, { x: 30, y: 40 });
    expect(next).toEqual({ origin: { x: 0, y: 0 }, width: 30, height: 40 });
    const flip = resizeAabbCorner({ x: 0, y: 0 }, 20, 10, 0, { x: 25, y: 15 });
    expect(flip).toEqual({ origin: { x: 20, y: 10 }, width: 5, height: 5 });
    expect(
      resizeAabbCorner({ x: 0, y: 0 }, 20, 10, 2, { x: 0, y: 0 }),
    ).toBeNull();
  });

  it("resizes a rect from an edge midpoint", () => {
    const right = resizeAabbEdge({ x: 0, y: 0 }, 20, 10, 1, { x: 50, y: 3 });
    expect(right).toEqual({ origin: { x: 0, y: 0 }, width: 50, height: 10 });
    const left = resizeAabbEdge({ x: 0, y: 0 }, 20, 10, 3, { x: 5, y: 0 });
    expect(left).toEqual({ origin: { x: 5, y: 0 }, width: 15, height: 10 });
    expect(resizeAabbEdge({ x: 0, y: 0 }, 20, 10, 1, { x: 0, y: 0 })).toBeNull();
  });
});

describe("applyEntityField", () => {
  it("edits line length and endpoints", () => {
    const longer = applyEntityField(line(), "length", 40);
    expect(longer).toMatchObject({
      type: "line",
      start: { x: 0, y: 0 },
      end: { x: 40, y: 0 },
    });
    expect(applyEntityField(line(), "length", 0)).toBeNull();
    expect(applyEntityField(line(), "endY", 7)).toMatchObject({
      end: { x: 10, y: 7 },
    });
  });

  it("edits rectangle width, height, and origin", () => {
    expect(applyEntityField(rect(), "width", 8)).toMatchObject({ width: 8 });
    expect(applyEntityField(rect(), "height", 0)).toBeNull();
    expect(applyEntityField(rect(), "originX", -3)).toMatchObject({
      origin: { x: -3, y: 0 },
    });
  });

  it("edits circle radius, diameter, and centre", () => {
    expect(applyEntityField(circle(), "radius", 9)).toMatchObject({ radius: 9 });
    expect(applyEntityField(circle(), "diameter", 10)).toMatchObject({
      radius: 5,
    });
    expect(applyEntityField(circle(), "radius", 0)).toBeNull();
    expect(applyEntityField(circle(), "centerX", 1)).toMatchObject({
      center: { x: 1, y: 5 },
    });
  });

  it("edits pill length (long axis) and slot width", () => {
    const longer = applyEntityField(pill(), "length", 60);
    expect(longer).toMatchObject({ width: 60, height: 10 });
    const thicker = applyEntityField(pill(), "slot", 16);
    expect(thicker).toMatchObject({ width: 40, height: 16 });
    expect(applyEntityField(pill(), "slot", 0)).toBeNull();
    const vertical: CadEntity = {
      id: "p2",
      type: "pill",
      layerId: "ly",
      origin: { x: 0, y: 0 },
      width: 8,
      height: 30,
    };
    expect(applyEntityField(vertical, "length", 50)).toMatchObject({
      width: 8,
      height: 50,
    });
  });

  it("edits arc radius, angles, and centre", () => {
    const r = applyEntityField(arc(), "radius", 20);
    expect(r).toMatchObject({ radius: 20 });
    const start = applyEntityField(arc(), "startAngle", 90);
    expect(start && start.type === "arc" ? start.startAngle : null).toBeCloseTo(
      Math.PI / 2,
    );
    expect(applyEntityField(arc(), "radius", -1)).toBeNull();
  });

  it("edits spline control points and polyline vertices / bulge", () => {
    expect(applyEntityField(spline(), "p1y", 12)).toMatchObject({
      controlPoints: [
        { x: 0, y: 0 },
        { x: 10, y: 12 },
        { x: 20, y: 0 },
      ],
    });
    const bumped = applyEntityField(poly(), "v0bulge", 0.25);
    expect(bumped && bumped.type === "polyline" ? bumped.vertices[0] : null).toMatchObject({
      bulge: 0.25,
    });
    const cleared = applyEntityField(poly(), "v0bulge", 0);
    expect(
      cleared && cleared.type === "polyline" ? cleared.vertices[0]?.bulge : "x",
    ).toBeUndefined();
  });

  it("lists inspector fields per shape", () => {
    expect(fieldsForEntity(line()).map((f) => f.id)).toEqual([
      "length",
      "startX",
      "startY",
      "endX",
      "endY",
    ]);
    expect(fieldsForEntity(circle()).map((f) => f.id)).toContain("diameter");
    expect(fieldsForEntity(pill()).map((f) => f.id)).toEqual([
      "length",
      "slot",
      "originX",
      "originY",
    ]);
  });
});

describe("edit handles", () => {
  it("exposes line endpoints plus a body handle", () => {
    const hs = handlesForEntity(line());
    expect(hs.map((h) => h.kind)).toEqual(["point", "point", "body"]);
    expect(hitHandle(hs, { x: 10, y: 0 }, 1)?.role).toBe("end");
    expect(hitHandle(hs, { x: 50, y: 50 }, 1)).toBeNull();
  });

  it("drags a line endpoint and the whole line", () => {
    const hs = handlesForEntity(line());
    const end = hs.find((h) => h.role === "end")!;
    const moved = applyHandleDrag(line(), end, { x: 10, y: 8 }, { x: 10, y: 0 });
    expect(moved).toMatchObject({ end: { x: 10, y: 8 }, start: { x: 0, y: 0 } });
    const body = hs.find((h) => h.kind === "body")!;
    const shifted = applyHandleDrag(
      line(),
      body,
      { x: 5, y: 4 },
      { x: 5, y: 0 },
    );
    expect(shifted).toMatchObject({
      start: { x: 0, y: 4 },
      end: { x: 10, y: 4 },
    });
  });

  it("resizes a rectangle from a corner and an edge, and moves the body", () => {
    const hs = handlesForEntity(rect());
    const corner = hs.find((h) => h.kind === "corner" && h.role === "2")!;
    expect(
      applyHandleDrag(rect(), corner, { x: 30, y: 25 }, corner.at),
    ).toMatchObject({ width: 30, height: 25, origin: { x: 0, y: 0 } });
    const edge = hs.find((h) => h.kind === "edge" && h.role === "1")!;
    expect(
      applyHandleDrag(rect(), edge, { x: 8, y: 5 }, edge.at),
    ).toMatchObject({ width: 8, height: 10 });
    const body = hs.find((h) => h.kind === "body")!;
    expect(
      applyHandleDrag(rect(), body, { x: 12, y: 5 }, { x: 10, y: 5 }),
    ).toMatchObject({ origin: { x: 2, y: 0 } });
    expect(
      applyHandleDrag(rect(), corner, { x: 0, y: 0 }, corner.at),
    ).toBeNull();
  });

  it("changes circle radius from the rim handle and moves the centre", () => {
    const hs = handlesForEntity(circle());
    const rim = hs.find((h) => h.kind === "radius")!;
    expect(
      applyHandleDrag(circle(), rim, { x: 5 + 10, y: 5 }, rim.at),
    ).toMatchObject({ radius: 10, center: { x: 5, y: 5 } });
    expect(
      applyHandleDrag(circle(), rim, { x: 5, y: 5 }, rim.at),
    ).toBeNull();
    const cen = hs.find((h) => h.role === "center")!;
    expect(
      applyHandleDrag(circle(), cen, { x: 1, y: 2 }, cen.at),
    ).toMatchObject({ center: { x: 1, y: 2 }, radius: 4 });
  });

  it("resizes a pill from end and width handles", () => {
    const hs = handlesForEntity(pill());
    const right = hs.find((h) => h.kind === "edge" && h.role === "1")!;
    expect(
      applyHandleDrag(pill(), right, { x: 70, y: 5 }, right.at),
    ).toMatchObject({ width: 70, height: 10 });
    const top = hs.find((h) => h.kind === "edge" && h.role === "2")!;
    expect(
      applyHandleDrag(pill(), top, { x: 20, y: 18 }, top.at),
    ).toMatchObject({ width: 40, height: 18 });
  });

  it("moves spline control points and polyline vertices", () => {
    const sh = handlesForEntity(spline()).find((h) => h.role === "v1")!;
    expect(
      applyHandleDrag(spline(), sh, { x: 11, y: 9 }, sh.at),
    ).toMatchObject({
      controlPoints: [
        { x: 0, y: 0 },
        { x: 11, y: 9 },
        { x: 20, y: 0 },
      ],
    });
    const ph = handlesForEntity(poly()).find((h) => h.role === "v0")!;
    const next = applyHandleDrag(poly(), ph, { x: -2, y: 1 }, ph.at);
    expect(next && next.type === "polyline" ? next.vertices[0] : null).toMatchObject({
      x: -2,
      y: 1,
      bulge: 0.5,
    });
  });

  it("moves arc endpoints in angle and the radius from the rim", () => {
    const hs = handlesForEntity(arc());
    const start = hs.find((h) => h.role === "start")!;
    const moved = applyHandleDrag(
      arc(),
      start,
      { x: 0, y: 10 },
      start.at,
    );
    expect(moved && moved.type === "arc" ? moved.startAngle : null).toBeCloseTo(
      Math.PI / 2,
    );
    const rim = hs.find((h) => h.kind === "radius")!;
    const fat = applyHandleDrag(arc(), rim, { x: 20, y: 20 }, rim.at);
    expect(fat && fat.type === "arc" ? fat.radius : null).toBeCloseTo(
      Math.hypot(20, 20),
    );
  });
});
