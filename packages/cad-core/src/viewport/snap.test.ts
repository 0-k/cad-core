import { describe, expect, it } from "vitest";
import { addEntity, createDefaultDocument } from "../domain/document";
import type { CadDocument, CadEntity, SnapKind, Vec2 } from "../domain/types";
import { snapKindLabel, snapPoint } from "./snap";

const SCALE = 1; // 10px threshold = 10 mm

function withEntities(...ents: CadEntity[]): CadDocument {
  let doc = createDefaultDocument("snap");
  const layerId = doc.layers[0]!.id;
  for (const e of ents) {
    doc = addEntity(doc, { ...e, layerId });
  }
  return doc;
}

function snap(
  world: Vec2,
  doc: CadDocument,
  extra: {
    grid?: boolean;
    ortho?: boolean;
    objectSnap?: boolean;
    from?: Vec2;
    ignoreIds?: readonly string[];
    scale?: number;
  } = {},
) {
  return snapPoint(world, doc, extra.scale ?? SCALE, {
    grid: extra.grid ?? false,
    ortho: extra.ortho ?? false,
    objectSnap: extra.objectSnap ?? true,
    from: extra.from,
    ignoreIds: extra.ignoreIds,
  });
}

function expectPoint(got: Vec2, want: Vec2, digits = 5) {
  expect(got.x).toBeCloseTo(want.x, digits);
  expect(got.y).toBeCloseTo(want.y, digits);
}

const line = (
  id: string,
  start: Vec2,
  end: Vec2,
): CadEntity => ({
  id,
  type: "line",
  layerId: "ly",
  start,
  end,
});

describe("snapPoint — endpoints", () => {
  it("snaps to line ends", () => {
    const doc = withEntities(line("l1", { x: 0, y: 0 }, { x: 40, y: 0 }));
    const r = snap({ x: 0.4, y: 0.3 }, doc);
    expect(r.kind).toBe("endpoint");
    expect(r.entityId).toBe("l1");
    expectPoint(r.point, { x: 0, y: 0 });
  });

  it("snaps to rect corners", () => {
    const doc = withEntities({
      id: "r1",
      type: "rect",
      layerId: "ly",
      origin: { x: 0, y: 0 },
      width: 20,
      height: 10,
    });
    const r = snap({ x: 20.3, y: 10.2 }, doc);
    expect(r.kind).toBe("endpoint");
    expectPoint(r.point, { x: 20, y: 10 });
  });

  it("snaps to polyline vertices", () => {
    const doc = withEntities({
      id: "pl1",
      type: "polyline",
      layerId: "ly",
      closed: false,
      vertices: [
        { x: 0, y: 0 },
        { x: 8, y: 0 },
        { x: 8, y: 6 },
      ],
    });
    const r = snap({ x: 8.2, y: 6.1 }, doc);
    expect(r.kind).toBe("endpoint");
    expectPoint(r.point, { x: 8, y: 6 });
  });

  it("snaps to arc ends", () => {
    const doc = withEntities({
      id: "a1",
      type: "arc",
      layerId: "ly",
      center: { x: 0, y: 0 },
      radius: 10,
      startAngle: 0,
      endAngle: Math.PI / 2,
      ccw: true,
    });
    const r = snap({ x: 10.2, y: 0.2 }, doc);
    expect(r.kind).toBe("endpoint");
    expectPoint(r.point, { x: 10, y: 0 });
  });

  it("snaps to spline endpoints", () => {
    const doc = withEntities({
      id: "s1",
      type: "spline",
      layerId: "ly",
      controlPoints: [
        { x: 0, y: 0 },
        { x: 10, y: 5 },
        { x: 20, y: 0 },
      ],
    });
    const r = snap({ x: 20.3, y: 0.2 }, doc);
    expect(r.kind).toBe("endpoint");
    expectPoint(r.point, { x: 20, y: 0 });
  });

  it("snaps to dimension endpoints", () => {
    const doc = withEntities({
      id: "d1",
      type: "dimension",
      layerId: "ly",
      from: { x: 2, y: 3 },
      to: { x: 18, y: 3 },
      offset: 10,
    });
    const r = snap({ x: 2.2, y: 3.1 }, doc);
    expect(r.kind).toBe("endpoint");
    expectPoint(r.point, { x: 2, y: 3 });
  });
});

describe("snapPoint — midpoints", () => {
  it("snaps to line midpoints", () => {
    const doc = withEntities(line("l1", { x: 0, y: 0 }, { x: 40, y: 0 }));
    const r = snap({ x: 20.2, y: 0.3 }, doc);
    expect(r.kind).toBe("midpoint");
    expectPoint(r.point, { x: 20, y: 0 });
  });

  it("snaps to rect edge midpoints", () => {
    const doc = withEntities({
      id: "r1",
      type: "rect",
      layerId: "ly",
      origin: { x: 0, y: 0 },
      width: 20,
      height: 10,
    });
    const r = snap({ x: 10.2, y: 0.2 }, doc);
    expect(r.kind).toBe("midpoint");
    expectPoint(r.point, { x: 10, y: 0 });
  });

  it("snaps to polyline segment midpoints", () => {
    const doc = withEntities({
      id: "pl1",
      type: "polyline",
      layerId: "ly",
      closed: false,
      vertices: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 8 },
      ],
    });
    const r = snap({ x: 5.1, y: 0.2 }, doc);
    expect(r.kind).toBe("midpoint");
    expectPoint(r.point, { x: 5, y: 0 });
  });

  it("snaps to arc midpoints", () => {
    const doc = withEntities({
      id: "a1",
      type: "arc",
      layerId: "ly",
      center: { x: 0, y: 0 },
      radius: 10,
      startAngle: 0,
      endAngle: Math.PI / 2,
      ccw: true,
    });
    const want = {
      x: 10 * Math.cos(Math.PI / 4),
      y: 10 * Math.sin(Math.PI / 4),
    };
    const r = snap({ x: want.x + 0.2, y: want.y - 0.2 }, doc);
    expect(r.kind).toBe("midpoint");
    expectPoint(r.point, want);
  });
});

describe("snapPoint — centers", () => {
  it("snaps to circle, ellipse, and arc centers", () => {
    const circleDoc = withEntities({
      id: "c1",
      type: "circle",
      layerId: "ly",
      center: { x: 12, y: 8 },
      radius: 4,
    });
    expect(snap({ x: 12.3, y: 8.2 }, circleDoc).kind).toBe("center");
    expectPoint(snap({ x: 12.3, y: 8.2 }, circleDoc).point, { x: 12, y: 8 });

    const ellDoc = withEntities({
      id: "e1",
      type: "ellipse",
      layerId: "ly",
      center: { x: 5, y: 5 },
      radiusX: 8,
      radiusY: 3,
    });
    expect(snap({ x: 5.2, y: 5.1 }, ellDoc).kind).toBe("center");

    const arcDoc = withEntities({
      id: "a1",
      type: "arc",
      layerId: "ly",
      center: { x: 0, y: 0 },
      radius: 20,
      startAngle: 0,
      endAngle: Math.PI / 2,
      ccw: true,
    });
    expect(snap({ x: 0.4, y: -0.3 }, arcDoc).kind).toBe("center");
  });

  it("snaps to rectangle and pill geometric centers", () => {
    const rectDoc = withEntities({
      id: "r1",
      type: "rect",
      layerId: "ly",
      origin: { x: 0, y: 0 },
      width: 20,
      height: 10,
    });
    const rr = snap({ x: 10.3, y: 5.2 }, rectDoc);
    expect(rr.kind).toBe("center");
    expectPoint(rr.point, { x: 10, y: 5 });

    const pillDoc = withEntities({
      id: "p1",
      type: "pill",
      layerId: "ly",
      origin: { x: 0, y: 0 },
      width: 40,
      height: 10,
    });
    const pr = snap({ x: 20.2, y: 5.1 }, pillDoc);
    expect(pr.kind).toBe("center");
    expectPoint(pr.point, { x: 20, y: 5 });
  });
});

describe("snapPoint — quadrant", () => {
  it("snaps to circle and ellipse quadrants", () => {
    const circleDoc = withEntities({
      id: "c1",
      type: "circle",
      layerId: "ly",
      center: { x: 0, y: 0 },
      radius: 10,
    });
    const cr = snap({ x: 0.3, y: 10.2 }, circleDoc);
    expect(cr.kind).toBe("quadrant");
    expectPoint(cr.point, { x: 0, y: 10 });

    const ellDoc = withEntities({
      id: "e1",
      type: "ellipse",
      layerId: "ly",
      center: { x: 0, y: 0 },
      radiusX: 12,
      radiusY: 6,
    });
    const er = snap({ x: 12.2, y: 0.2 }, ellDoc);
    expect(er.kind).toBe("quadrant");
    expectPoint(er.point, { x: 12, y: 0 });
  });
});

describe("snapPoint — intersections", () => {
  it("snaps to segment–segment intersections", () => {
    const doc = withEntities(
      line("a", { x: 0, y: 0 }, { x: 20, y: 0 }),
      line("b", { x: 4, y: -10 }, { x: 4, y: 20 }),
    );
    const r = snap({ x: 4.2, y: 0.2 }, doc);
    expect(r.kind).toBe("intersection");
    expectPoint(r.point, { x: 4, y: 0 });
  });

  it("snaps to segment–circle intersections", () => {
    const doc = withEntities(
      line("a", { x: 0, y: 0 }, { x: 30, y: 0 }),
      {
        id: "c1",
        type: "circle",
        layerId: "ly",
        center: { x: 10, y: 0 },
        radius: 5,
      },
    );
    const r = snap({ x: 5.2, y: 0.2 }, doc);
    expect(r.kind).toBe("intersection");
    expectPoint(r.point, { x: 5, y: 0 });
  });

  it("snaps to circle–circle intersections", () => {
    const doc = withEntities(
      {
        id: "c1",
        type: "circle",
        layerId: "ly",
        center: { x: 0, y: 0 },
        radius: 5,
      },
      {
        id: "c2",
        type: "circle",
        layerId: "ly",
        center: { x: 8, y: 0 },
        radius: 5,
      },
    );
    const y = Math.sqrt(25 - 16);
    const r = snap({ x: 4.2, y: y - 0.2 }, doc);
    expect(r.kind).toBe("intersection");
    expectPoint(r.point, { x: 4, y });
  });

  it("snaps to segment–arc intersections on the swept arc only", () => {
    const doc = withEntities(
      line("a", { x: -2, y: 5 }, { x: 12, y: 5 }),
      {
        id: "arc",
        type: "arc",
        layerId: "ly",
        center: { x: 0, y: 0 },
        radius: 10,
        startAngle: 0,
        endAngle: Math.PI / 2,
        ccw: true,
      },
    );
    const x = Math.sqrt(100 - 25);
    const r = snap({ x: x + 0.2, y: 5.2 }, doc);
    expect(r.kind).toBe("intersection");
    expectPoint(r.point, { x, y: 5 });
  });
});

describe("snapPoint — collinear extension", () => {
  it("snaps onto a line extension and emits a guide from the nearest endpoint", () => {
    const doc = withEntities(line("l1", { x: 0, y: 0 }, { x: 10, y: 0 }));
    const r = snap({ x: 25, y: 0.4 }, doc);
    expect(r.kind).toBe("collinear");
    expectPoint(r.point, { x: 25, y: 0 });
    expect(r.guides).toHaveLength(1);
    const g = r.guides![0]!;
    expect(g.kind).toBe("collinear");
    expectPoint(g.from, { x: 10, y: 0 });
    expectPoint(g.to, { x: 25, y: 0 });
    expectPoint(g.sourcePoint!, { x: 10, y: 0 });
  });

  it("snaps collinear to rect edges and polyline segments", () => {
    const rectDoc = withEntities({
      id: "r1",
      type: "rect",
      layerId: "ly",
      origin: { x: 0, y: 0 },
      width: 10,
      height: 8,
    });
    const rr = snap({ x: 22, y: 0.3 }, rectDoc);
    expect(rr.kind).toBe("collinear");
    expectPoint(rr.point, { x: 22, y: 0 });

    const polyDoc = withEntities({
      id: "pl1",
      type: "polyline",
      layerId: "ly",
      closed: false,
      vertices: [
        { x: 0, y: 2 },
        { x: 8, y: 2 },
      ],
    });
    const pr = snap({ x: 18, y: 2.4 }, polyDoc);
    expect(pr.kind).toBe("collinear");
    expectPoint(pr.point, { x: 18, y: 2 });
  });
});

describe("snapPoint — alignment inference", () => {
  it("snaps horizontally to a key point and emits a horizontal guide", () => {
    const doc = withEntities(
      line("l1", { x: 0, y: 50 }, { x: 6, y: 62 }),
    );
    const r = snap({ x: 30, y: 50.3 }, doc);
    expect(r.kind).toBe("alignment");
    expectPoint(r.point, { x: 30, y: 50 });
    expect(r.guides).toHaveLength(1);
    expect(r.guides![0]!.kind).toBe("horizontal");
    expectPoint(r.guides![0]!.from, { x: 0, y: 50 });
    expectPoint(r.guides![0]!.to, { x: 30, y: 50 });
  });

  it("snaps vertically to a key point and emits a vertical guide", () => {
    const doc = withEntities(
      line("l1", { x: 40, y: 0 }, { x: 52, y: 5 }),
    );
    const r = snap({ x: 40.3, y: 28 }, doc);
    expect(r.kind).toBe("alignment");
    expectPoint(r.point, { x: 40, y: 28 });
    expect(r.guides).toHaveLength(1);
    expect(r.guides![0]!.kind).toBe("vertical");
    expectPoint(r.guides![0]!.from, { x: 40, y: 0 });
  });

  it("aligns with opts.from", () => {
    const doc = withEntities();
    const r = snap(
      { x: 12.2, y: 40 },
      doc,
      { from: { x: 12, y: 0 } },
    );
    expect(r.kind).toBe("alignment");
    expectPoint(r.point, { x: 12, y: 40 });
    expect(r.guides![0]!.kind).toBe("vertical");
  });
});

describe("snapPoint — dual-guide intersection", () => {
  it("snaps to H/V alignment intersection and emits both guides", () => {
    const doc = withEntities(
      line("hsrc", { x: 0, y: 50 }, { x: 5, y: 61 }),
      line("vsrc", { x: 40, y: 0 }, { x: 51, y: 4 }),
    );
    const r = snap({ x: 40.3, y: 50.3 }, doc);
    expect(r.kind).toBe("alignment");
    expectPoint(r.point, { x: 40, y: 50 });
    expect(r.guides).toHaveLength(2);
    const kinds = r.guides!.map((g) => g.kind).sort();
    expect(kinds).toEqual(["horizontal", "vertical"]);
  });

  it("snaps to collinear + alignment intersection with both guides", () => {
    const doc = withEntities(
      line("diag", { x: 0, y: 0 }, { x: 10, y: 10 }),
      line("vsrc", { x: 20, y: 0 }, { x: 28, y: 3 }),
    );
    const r = snap({ x: 20.3, y: 20.2 }, doc);
    expect(r.kind).toBe("collinear");
    expectPoint(r.point, { x: 20, y: 20 });
    expect(r.guides).toHaveLength(2);
    const kinds = r.guides!.map((g) => g.kind).sort();
    expect(kinds).toEqual(["collinear", "vertical"]);
  });
});

describe("snapPoint — ignoreIds, priority, guides", () => {
  it("skips object snaps (including intersections) on ignoreIds", () => {
    const doc = withEntities(
      line("a", { x: 0, y: 0 }, { x: 20, y: 0 }),
      line("b", { x: 4, y: -10 }, { x: 4, y: 20 }),
    );
    const both = snap({ x: 4.1, y: 0.1 }, doc, { ignoreIds: ["a", "b"] });
    expect(both.kind).not.toBe("intersection");
    expect(both.kind).not.toBe("endpoint");
    expect(both.kind).not.toBe("collinear");

    const one = snap({ x: 4.1, y: 0.1 }, doc, { ignoreIds: ["a"] });
    expect(one.kind).not.toBe("intersection");
  });

  it("lets endpoint win over collinear when both are in tolerance", () => {
    const doc = withEntities(line("l1", { x: 0, y: 0 }, { x: 40, y: 0 }));
    const r = snap({ x: 0.3, y: 0.3 }, doc);
    expect(r.kind).toBe("endpoint");
    expectPoint(r.point, { x: 0, y: 0 });
  });

  it("lets midpoint win over collinear", () => {
    const doc = withEntities(line("l1", { x: 0, y: 0 }, { x: 40, y: 0 }));
    const r = snap({ x: 20.2, y: 0.3 }, doc);
    expect(r.kind).toBe("midpoint");
  });

  it("lets center win over alignment", () => {
    const doc = withEntities({
      id: "c1",
      type: "circle",
      layerId: "ly",
      center: { x: 10, y: 10 },
      radius: 4,
    });
    const r = snap({ x: 10.2, y: 10.2 }, doc);
    expect(r.kind).toBe("center");
  });

  it("emits a perpendicular guide from `from` to the foot", () => {
    const doc = withEntities(line("l1", { x: 0, y: 0 }, { x: 40, y: 0 }));
    const r = snap({ x: 10.2, y: 8 }, doc, { from: { x: 10, y: 12 } });
    expect(r.kind).toBe("perpendicular");
    expectPoint(r.point, { x: 10, y: 0 });
    expect(r.guides).toHaveLength(1);
    expect(r.guides![0]!.kind).toBe("perpendicular");
    expectPoint(r.guides![0]!.from, { x: 10, y: 12 });
    expectPoint(r.guides![0]!.to, { x: 10, y: 0 });
  });

  it("does not object-snap when objectSnap is false", () => {
    const doc = withEntities(line("l1", { x: 0, y: 0 }, { x: 10, y: 0 }));
    const r = snap({ x: 0.2, y: 0.2 }, doc, { objectSnap: false });
    expect(r.kind).toBe("grid");
    expectPoint(r.point, { x: 0.2, y: 0.2 });
  });
});

describe("snapKindLabel", () => {
  it("covers every snap kind", () => {
    const labels: Record<SnapKind, string> = {
      endpoint: "END",
      midpoint: "MID",
      center: "CEN",
      quadrant: "QUA",
      intersection: "INT",
      collinear: "COL",
      alignment: "ALN",
      nearest: "NEA",
      perpendicular: "PER",
      grid: "GRID",
    };
    for (const [kind, label] of Object.entries(labels) as [SnapKind, string][]) {
      expect(snapKindLabel(kind)).toBe(label);
    }
  });
});
