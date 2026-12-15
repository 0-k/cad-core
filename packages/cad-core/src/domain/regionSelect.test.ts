import { describe, expect, it } from "vitest";
import {
  collectIdsInsideShape,
  mergeSceneSelection,
  packPickId,
  pointInRegion,
  regionDragBlocksCamera,
  regionDragShouldDrawOverlay,
  unpackPickId,
  type RegionShape,
} from "./regionSelect";
import type { SceneSelectionItem } from "./sceneSelection";

const bodyA: SceneSelectionItem = { kind: "body", featureId: "ex-a" };
const bodyB: SceneSelectionItem = { kind: "body", featureId: "ex-b" };
const faceA: SceneSelectionItem = {
  kind: "face",
  featureId: "ex-a",
  faceKey: "11",
};

const rect: RegionShape = { kind: "rect", x0: 10, y0: 10, x1: 40, y1: 30 };
const inverted: RegionShape = { kind: "rect", x0: 40, y0: 30, x1: 10, y1: 10 };
const triangle: RegionShape = {
  kind: "lasso",
  points: [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 0, y: 10 },
  ],
};

describe("region inclusion", () => {
  it("point-in-rect covers inverted drags and excludes outside", () => {
    expect(pointInRegion({ x: 10, y: 10 }, rect)).toBe(true);
    expect(pointInRegion({ x: 40, y: 30 }, rect)).toBe(true);
    expect(pointInRegion({ x: 25, y: 20 }, rect)).toBe(true);
    expect(pointInRegion({ x: 9, y: 20 }, rect)).toBe(false);
    expect(pointInRegion({ x: 25, y: 31 }, rect)).toBe(false);
    expect(pointInRegion({ x: 25, y: 20 }, inverted)).toBe(true);
    expect(pointInRegion({ x: 0, y: 0 }, inverted)).toBe(false);
  });

  it("point-in-polygon uses even-odd and rejects sparse lassos", () => {
    expect(pointInRegion({ x: 2, y: 2 }, triangle)).toBe(true);
    expect(pointInRegion({ x: 8, y: 8 }, triangle)).toBe(false);
    expect(pointInRegion({ x: -1, y: 1 }, triangle)).toBe(false);
    expect(
      pointInRegion(
        { x: 1, y: 1 },
        { kind: "lasso", points: [{ x: 0, y: 0 }, { x: 10, y: 0 }] },
      ),
    ).toBe(false);
  });
});

describe("region selection merge", () => {
  it("unions matching items without duplicates or toggles", () => {
    expect(
      mergeSceneSelection([bodyA], [bodyA, bodyB], "body"),
    ).toEqual([bodyA, bodyB]);
  });

  it("drops picks that do not match the filter", () => {
    expect(mergeSceneSelection([bodyA], [faceA, bodyB], "body")).toEqual([
      bodyA,
      bodyB,
    ]);
    expect(mergeSceneSelection([], [bodyA, faceA], "face")).toEqual([faceA]);
  });
});

describe("pick-buffer decode", () => {
  it("collects unique ids whose pixels lie inside the shape", () => {
    const [r1, g1, b1] = packPickId(3);
    const [r2, g2, b2] = packPickId(7);
    expect(unpackPickId(r1, g1, b1)).toBe(3);
    // 2x2 RGBA: (0,0)=id3, (1,0)=id7, (0,1)=0, (1,1)=id3
    const rgba = new Uint8Array([
      r1, g1, b1, 255, r2, g2, b2, 255, 0, 0, 0, 255, r1, g1, b1, 255,
    ]);
    const insideRight: RegionShape = {
      kind: "rect",
      x0: 1,
      y0: 0,
      x1: 1,
      y1: 0,
    };
    expect(collectIdsInsideShape(rgba, 2, 2, 0, 0, insideRight)).toEqual([7]);
    expect(collectIdsInsideShape(rgba, 2, 2, 0, 0, { kind: "rect", x0: 0, y0: 0, x1: 1, y1: 1 }).sort()).toEqual(
      [3, 7],
    );
  });
});

describe("region drag camera swallow", () => {
  it("blocks orbit while drawing and after Escape until pointerup", () => {
    expect(regionDragBlocksCamera(null)).toBe(false);
    expect(regionDragShouldDrawOverlay(null)).toBe(false);
    const drawing = { cancelled: false };
    expect(regionDragBlocksCamera(drawing)).toBe(true);
    expect(regionDragShouldDrawOverlay(drawing)).toBe(true);
    const afterEsc = { cancelled: true };
    expect(regionDragBlocksCamera(afterEsc)).toBe(true);
    expect(regionDragShouldDrawOverlay(afterEsc)).toBe(false);
  });
});
