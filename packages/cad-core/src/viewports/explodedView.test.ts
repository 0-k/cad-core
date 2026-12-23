import { describe, expect, it } from "vitest";
import {
  bodyCentroid,
  clampPercent,
  explodedOffsets,
  meanPoint,
  sceneBoundingRadius,
} from "./explodedView";

const left = {
  id: "a",
  min: { x: 0, y: 0, z: 0 },
  max: { x: 10, y: 10, z: 10 },
};
const right = {
  id: "b",
  min: { x: 20, y: 0, z: 0 },
  max: { x: 30, y: 10, z: 10 },
};

describe("explodedView", () => {
  it("returns zero offsets for 0–1 bodies and for 0%", () => {
    expect(explodedOffsets([], 100)).toEqual({});
    expect(explodedOffsets([left], 100)).toEqual({
      a: { x: 0, y: 0, z: 0 },
    });
    const atZero = explodedOffsets([left, right], 0);
    expect(atZero.a).toEqual({ x: 0, y: 0, z: 0 });
    expect(atZero.b).toEqual({ x: 0, y: 0, z: 0 });
    expect(clampPercent(-10)).toBe(0);
    expect(clampPercent(140)).toBe(100);
  });

  it("offsets two separated bodies radially from the assembly centroid", () => {
    expect(bodyCentroid(left)).toEqual({ x: 5, y: 5, z: 5 });
    expect(bodyCentroid(right)).toEqual({ x: 25, y: 5, z: 5 });
    expect(meanPoint([bodyCentroid(left), bodyCentroid(right)])).toEqual({
      x: 15,
      y: 5,
      z: 5,
    });

    const radius = sceneBoundingRadius([left, right]);
    const half = explodedOffsets([left, right], 50);
    expect(half.a!.x).toBeCloseTo(-radius * 0.5, 10);
    expect(half.a!.y).toBeCloseTo(0, 10);
    expect(half.a!.z).toBeCloseTo(0, 10);
    expect(half.b!.x).toBeCloseTo(radius * 0.5, 10);
    expect(half.b!.y).toBeCloseTo(0, 10);

    const full = explodedOffsets([left, right], 100);
    expect(full.a!.x).toBeCloseTo(-radius, 10);
    expect(full.b!.x).toBeCloseTo(radius, 10);
    expect(Math.hypot(full.a!.x, full.a!.y, full.a!.z)).toBeCloseTo(radius, 10);
  });

  it("spreads coincident centroids along +Z instead of collapsing", () => {
    const p1 = {
      id: "p1",
      min: { x: 0, y: 0, z: 0 },
      max: { x: 10, y: 10, z: 10 },
    };
    const p2 = {
      id: "p2",
      min: { x: 0, y: 0, z: 0 },
      max: { x: 10, y: 10, z: 10 },
    };
    const radius = sceneBoundingRadius([p1, p2]);
    const offsets = explodedOffsets([p1, p2], 100);
    expect(offsets.p1!.x).toBeCloseTo(0, 10);
    expect(offsets.p1!.y).toBeCloseTo(0, 10);
    expect(offsets.p2!.x).toBeCloseTo(0, 10);
    expect(offsets.p2!.y).toBeCloseTo(0, 10);
    expect(offsets.p1!.z).toBeCloseTo(-radius, 10);
    expect(offsets.p2!.z).toBeCloseTo(radius, 10);
  });

  it("keeps the middle of three coincident bodies at the centroid", () => {
    const boxes = [0, 1, 2].map((i) => ({
      id: `c${i}`,
      min: { x: 0, y: 0, z: 0 },
      max: { x: 4, y: 4, z: 4 },
    }));
    const radius = sceneBoundingRadius(boxes);
    const offsets = explodedOffsets(boxes, 100);
    expect(offsets.c0!.z).toBeCloseTo(-radius, 10);
    expect(offsets.c1!.z).toBeCloseTo(0, 10);
    expect(offsets.c2!.z).toBeCloseTo(radius, 10);
  });

  it("uses a vertical fallback for a body sitting on the assembly centroid", () => {
    const a = {
      id: "side",
      min: { x: 0, y: 0, z: 0 },
      max: { x: 10, y: 10, z: 10 },
    };
    const b = {
      id: "mid",
      min: { x: 10, y: 0, z: 0 },
      max: { x: 20, y: 10, z: 10 },
    };
    const c = {
      id: "other",
      min: { x: 20, y: 0, z: 0 },
      max: { x: 30, y: 10, z: 10 },
    };
    // Centroids at x=5, 15, 25 → assembly x=15, so `mid` coincides.
    const radius = sceneBoundingRadius([a, b, c]);
    const offsets = explodedOffsets([a, b, c], 100);
    expect(offsets.mid!.x).toBeCloseTo(0, 10);
    expect(offsets.mid!.y).toBeCloseTo(0, 10);
    expect(offsets.mid!.z).toBeCloseTo(radius, 10);
    expect(offsets.side!.x).toBeLessThan(0);
    expect(offsets.other!.x).toBeGreaterThan(0);
  });
});
