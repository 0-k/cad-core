import { describe, expect, it } from "vitest";
import {
  buildRegions,
  loopArea,
  loopsFromEntities,
  pointInLoop,
} from "./regions";
import type { CadEntity } from "./types";

const L = "layer";

function rect(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
): CadEntity {
  return { id, type: "rect", layerId: L, origin: { x, y }, width: w, height: h };
}

function circle(
  id: string,
  x: number,
  y: number,
  r: number,
): CadEntity {
  return { id, type: "circle", layerId: L, center: { x, y }, radius: r };
}

function line(
  id: string,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): CadEntity {
  return {
    id,
    type: "line",
    layerId: L,
    start: { x: x0, y: y0 },
    end: { x: x1, y: y1 },
  };
}

describe("loopsFromEntities", () => {
  it("keeps a rectangle as 4 exact corners", () => {
    const { loops, problems } = loopsFromEntities([rect("r", 0, 0, 10, 5)]);
    expect(problems).toEqual([]);
    expect(loops).toHaveLength(1);
    expect(loops[0]).toMatchObject({
      kind: "poly",
      pts: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 5 },
        { x: 0, y: 5 },
      ],
    });
  });

  it("keeps a circle as an exact circle loop", () => {
    const { loops } = loopsFromEntities([circle("c", 4, 5, 3)]);
    expect(loops).toEqual([
      {
        kind: "circle",
        center: { x: 4, y: 5 },
        radius: 3,
        entityIds: ["c"],
      },
    ]);
  });

  it("four lines forming a square = 1 loop", () => {
    const { loops, problems } = loopsFromEntities([
      line("a", 0, 0, 10, 0),
      line("b", 10, 0, 10, 10),
      line("c", 10, 10, 0, 10),
      line("d", 0, 10, 0, 0),
    ]);
    expect(problems).toEqual([]);
    expect(loops).toHaveLength(1);
    expect(loops[0]!.kind).toBe("poly");
    if (loops[0]!.kind !== "poly") return;
    expect(loops[0].pts).toHaveLength(4);
    expect(loopArea(loops[0])).toBeCloseTo(100, 6);
    expect(loops[0].entityIds.sort()).toEqual(["a", "b", "c", "d"]);
  });

  it("reports an open chain", () => {
    const { loops, problems } = loopsFromEntities([
      line("a", 0, 0, 10, 0),
      line("b", 10, 0, 10, 10),
    ]);
    expect(loops).toHaveLength(0);
    expect(problems).toHaveLength(1);
    expect(problems[0]!.reason).toBe("open-chain");
    expect(problems[0]!.entityIds.sort()).toEqual(["a", "b"]);
  });

  it("reports a branch (T-junction)", () => {
    const { loops, problems } = loopsFromEntities([
      line("a", 0, 0, 10, 0),
      line("b", 10, 0, 20, 0),
      line("c", 10, 0, 10, 10),
    ]);
    expect(loops).toHaveLength(0);
    expect(problems.some((p) => p.reason === "branch")).toBe(true);
  });
});

describe("buildRegions", () => {
  it("rect with 3 circles = 1 region with 3 holes", () => {
    const { loops, problems: p1 } = loopsFromEntities([
      rect("outer", 0, 0, 100, 80),
      circle("h1", 20, 20, 5),
      circle("h2", 50, 20, 5),
      circle("h3", 80, 40, 8),
    ]);
    expect(p1).toEqual([]);
    const { regions, problems } = buildRegions(loops);
    expect(problems).toEqual([]);
    expect(regions).toHaveLength(1);
    expect(regions[0]!.outer.kind).toBe("poly");
    expect(regions[0]!.holes).toHaveLength(3);
    expect(regions[0]!.holes.every((h) => h.kind === "circle")).toBe(true);
  });

  it("island inside a hole = second region", () => {
    const { loops } = loopsFromEntities([
      rect("outer", 0, 0, 100, 100),
      circle("hole", 50, 50, 30),
      rect("island", 40, 40, 20, 20),
    ]);
    const { regions, problems } = buildRegions(loops);
    expect(problems).toEqual([]);
    expect(regions).toHaveLength(2);
    const withHole = regions.find((r) => r.holes.length === 1);
    const island = regions.find((r) => r.holes.length === 0);
    expect(withHole).toBeDefined();
    expect(island).toBeDefined();
    expect(withHole!.outer.entityIds).toEqual(["outer"]);
    expect(withHole!.holes[0]!.entityIds).toEqual(["hole"]);
    expect(island!.outer.entityIds).toEqual(["island"]);
  });

  it("two disjoint rects = 2 regions", () => {
    const { loops } = loopsFromEntities([
      rect("a", 0, 0, 10, 10),
      rect("b", 40, 0, 10, 10),
    ]);
    const { regions, problems } = buildRegions(loops);
    expect(problems).toEqual([]);
    expect(regions).toHaveLength(2);
    expect(regions.every((r) => r.holes.length === 0)).toBe(true);
  });

  it("nested depth 3: outer → hole → island → island-hole", () => {
    const { loops } = loopsFromEntities([
      rect("outer", 0, 0, 100, 100),
      circle("h1", 50, 50, 30),
      rect("island", 40, 40, 20, 20),
      circle("h2", 50, 50, 5),
    ]);
    const { regions, problems } = buildRegions(loops);
    expect(problems).toEqual([]);
    expect(regions).toHaveLength(2);
    const outer = regions.find((r) => r.outer.entityIds.includes("outer"));
    const island = regions.find((r) => r.outer.entityIds.includes("island"));
    expect(outer?.holes).toHaveLength(1);
    expect(outer?.holes[0]?.entityIds).toEqual(["h1"]);
    expect(island?.holes).toHaveLength(1);
    expect(island?.holes[0]?.entityIds).toEqual(["h2"]);
    expect(pointInLoop({ x: 50, y: 50 }, island!.holes[0]!)).toBe(true);
  });

  it("crossing loops are reported and skipped", () => {
    const { loops } = loopsFromEntities([
      rect("a", 0, 0, 20, 20),
      rect("b", 10, 10, 20, 20),
    ]);
    const { regions, problems } = buildRegions(loops);
    expect(regions).toHaveLength(0);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems[0]!.reason).toBe("self-intersect");
  });
});
