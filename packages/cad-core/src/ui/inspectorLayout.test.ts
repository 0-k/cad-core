import { describe, expect, it } from "vitest";
import { fieldsForEntity } from "../domain/entityEdit";
import type { CadEntity } from "../domain/types";
import { groupGeomFields } from "./inspectorLayout";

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

const poly = (): CadEntity => ({
  id: "pl1",
  type: "polyline",
  layerId: "ly",
  closed: true,
  vertices: [
    { x: 0, y: 0, bulge: 0.5 },
    { x: 10, y: 0 },
  ],
});

function ids(groups: ReturnType<typeof groupGeomFields>): string[][] {
  return groups.map((g) => g.map((f) => f.id));
}

describe("groupGeomFields", () => {
  it("pairs W/H and X/Y on a rectangle without dropping fields", () => {
    expect(ids(groupGeomFields(fieldsForEntity(rect())))).toEqual([
      ["width", "height"],
      ["originX", "originY"],
    ]);
  });

  it("keeps line length full-width and pairs start/end XY", () => {
    expect(ids(groupGeomFields(fieldsForEntity(line())))).toEqual([
      ["length"],
      ["startX", "startY"],
      ["endX", "endY"],
    ]);
  });

  it("pairs radius/diameter and centre XY on a circle", () => {
    expect(ids(groupGeomFields(fieldsForEntity(circle())))).toEqual([
      ["radius", "diameter"],
      ["centerX", "centerY"],
    ]);
  });

  it("pairs arc start/end angles and leaves bulge unpaired on polylines", () => {
    expect(ids(groupGeomFields(fieldsForEntity(arc())))).toEqual([
      ["radius"],
      ["startAngle", "endAngle"],
      ["centerX", "centerY"],
    ]);
    expect(ids(groupGeomFields(fieldsForEntity(poly())))).toEqual([
      ["v0x", "v0y"],
      ["v0bulge"],
      ["v1x", "v1y"],
      ["v1bulge"],
    ]);
  });
});
