import { describe, expect, it } from "vitest";
import {
  axisSpan,
  boxCenter,
  clamp01,
  distanceToPlane,
  isClippedByPlane,
  sectionClipPlane,
  sectionIndicatorSize,
  sectionNormal,
  sectionOffset,
  unionBoxes,
} from "./sectionSlice";

const box: { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } } =
  {
    min: { x: -10, y: 0, z: 2 },
    max: { x: 30, y: 40, z: 22 },
  };

describe("sectionSlice", () => {
  it("unions boxes and reports axis spans", () => {
    const a = {
      min: { x: 0, y: 0, z: 0 },
      max: { x: 10, y: 2, z: 4 },
    };
    const b = {
      min: { x: -4, y: 1, z: -1 },
      max: { x: 1, y: 8, z: 3 },
    };
    expect(unionBoxes([])).toBeNull();
    expect(unionBoxes([a, b])).toEqual({
      min: { x: -4, y: 0, z: -1 },
      max: { x: 10, y: 8, z: 4 },
    });
    expect(axisSpan(box, "x")).toEqual({ min: -10, max: 30 });
    expect(axisSpan(box, "y")).toEqual({ min: 0, max: 40 });
    expect(axisSpan(box, "z")).toEqual({ min: 2, max: 22 });
    expect(boxCenter(box)).toEqual({ x: 10, y: 20, z: 12 });
  });

  it("lerps the plane offset across the scene bounds on each axis", () => {
    expect(sectionOffset(box, "x", 0)).toBe(-10);
    expect(sectionOffset(box, "x", 1)).toBe(30);
    expect(sectionOffset(box, "x", 0.5)).toBe(10);
    expect(sectionOffset(box, "y", 0.25)).toBe(10);
    expect(sectionOffset(box, "z", 1)).toBe(22);
    expect(sectionOffset(box, "x", -4)).toBe(-10);
    expect(sectionOffset(box, "x", 9)).toBe(30);
    expect(clamp01(Number.NaN)).toBe(0.5);
  });

  it("uses the degenerate bound when the axis span is zero", () => {
    const flat = {
      min: { x: 5, y: 1, z: 1 },
      max: { x: 5, y: 3, z: 7 },
    };
    expect(sectionOffset(flat, "x", 0)).toBe(5);
    expect(sectionOffset(flat, "x", 1)).toBe(5);
    expect(sectionOffset(flat, "x", 0.5)).toBe(5);
  });

  it("builds a clip plane whose normal side is discarded (Three.js convention)", () => {
    const plane = sectionClipPlane(box, "x", 0.5, false);
    expect(plane.normal).toEqual({ x: 1, y: 0, z: 0 });
    expect(plane.point.x).toBe(10);
    expect(plane.point.y).toBe(20);
    expect(plane.point.z).toBe(12);
    expect(Math.abs(distanceToPlane(plane, plane.point))).toBeLessThan(1e-12);

    expect(isClippedByPlane(plane, { x: 20, y: 0, z: 0 })).toBe(true);
    expect(isClippedByPlane(plane, { x: 0, y: 0, z: 0 })).toBe(false);
    expect(isClippedByPlane(plane, { x: 10, y: 0, z: 0 })).toBe(false);
  });

  it("flips the kept half-space when the plane normal is inverted", () => {
    const keptPos = sectionClipPlane(box, "z", 0.5, false);
    const keptNeg = sectionClipPlane(box, "z", 0.5, true);
    expect(sectionNormal("z", false)).toEqual({ x: 0, y: 0, z: 1 });
    expect(sectionNormal("z", true)).toEqual({ x: 0, y: 0, z: -1 });
    expect(keptPos.point.z).toBe(12);
    expect(keptNeg.point.z).toBe(12);

    const above = { x: 10, y: 20, z: 20 };
    const below = { x: 10, y: 20, z: 4 };
    expect(isClippedByPlane(keptPos, above)).toBe(true);
    expect(isClippedByPlane(keptPos, below)).toBe(false);
    expect(isClippedByPlane(keptNeg, above)).toBe(false);
    expect(isClippedByPlane(keptNeg, below)).toBe(true);
  });

  it("sizes the slice indicator from the perpendicular AABB spans", () => {
    expect(sectionIndicatorSize(box, "x")).toEqual({ width: 40, height: 20 });
    expect(sectionIndicatorSize(box, "y")).toEqual({ width: 40, height: 20 });
    expect(sectionIndicatorSize(box, "z")).toEqual({ width: 40, height: 40 });
    const tiny = {
      min: { x: 0, y: 0, z: 0 },
      max: { x: 0, y: 0, z: 0 },
    };
    expect(sectionIndicatorSize(tiny, "z", 2)).toEqual({ width: 2, height: 2 });
  });
});
