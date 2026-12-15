/**
 * Custom sketch-plane placement: cut on a box top, join on a 30° frame,
 * and a standard-plane hash/volume baseline (occt-wasm in Node).
 */
import { OcctKernel } from "occt-wasm";
import { beforeAll, describe, expect, it } from "vitest";
import { addEntity, createDefaultDocument } from "../domain/document";
import {
  addFeature,
  createExtrudeFeature,
  createHoleFeature,
  createLoftFeature,
  createPipeFeature,
  createSketchFeature,
  createSweepFeature,
} from "../domain/features";
import { sketchCustomFrameHashKey } from "../domain/layers";
import {
  frameFromThreePoints,
  frameToMatrix,
  frameToWorld,
  type PlaneFrame,
} from "../domain/planeFrame";
import { buildRegions, loopsFromEntities } from "../domain/regions";
import type { CadEntity } from "../domain/types";
import { hashFeatureSolid } from "../viewports/rebuildFeatures";
import { profilePointToWorld } from "./occtClient";
import { extrudeRegionsOnKernel } from "./occtRegionExtrude";

/** Recorded on main 24ab138 / 5331ef2 (legacy extrude, no new fields). */
const LEGACY_EXTRUDE_HASH =
  "ex:feat-ex:feat-sk:5:0:positive:5:top:0:none:0:0:R:0,0,10,20:";

/** Principal-plane hashes (no :frm:). Changing these is a legacy-hash break. */
const LEGACY_LOFT_HASH =
  "loft:feat-loft:0:0:feat-sk1:top:0:R:0,0,10,10;feat-sk2:top:0:R:0,0,10,10:";
const LEGACY_SWEEP_HASH =
  "sw:feat-sw:feat-sk:L:0,0,20,0:top:0:top:0:0:";
const LEGACY_PIPE_HASH = "pipe:feat-pipe:2:L:0,0,20,0:top:0:0:";
const LEGACY_HOLE_HASH = "hole:feat-hole:feat-ex:8:20:top:0,0:0:0:";

let kernel: OcctKernel;

beforeAll(async () => {
  kernel = await OcctKernel.init();
}, 120_000);

function withinPct(actual: number, expected: number, pct: number): void {
  const rel = Math.abs(actual - expected) / Math.abs(expected);
  expect(rel, `volume ${actual} vs ${expected} (rel ${rel})`).toBeLessThan(
    pct / 100,
  );
}

function regionsOf(entities: CadEntity[]) {
  const { loops, problems: p1 } = loopsFromEntities(entities);
  const { regions, problems: p2 } = buildRegions(loops);
  expect(p1).toEqual([]);
  expect(p2).toEqual([]);
  return regions;
}

function circle(
  id: string,
  x: number,
  y: number,
  r: number,
  layerId = "L",
): CadEntity {
  return {
    id,
    type: "circle",
    layerId,
    center: { x, y },
    radius: r,
  };
}

function rect(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  layerId = "L",
): CadEntity {
  return {
    id,
    type: "rect",
    layerId,
    origin: { x, y },
    width: w,
    height: h,
  };
}

function topFrame(z: number): PlaneFrame {
  return {
    origin: { x: 0, y: 0, z },
    u: { x: 1, y: 0, z: 0 },
    v: { x: 0, y: 1, z: 0 },
    n: { x: 0, y: 0, z: 1 },
  };
}

function faceNormalMatches(
  shape: Parameters<OcctKernel["getSubShapes"]>[0],
  n: { x: number; y: number; z: number },
): boolean {
  const faces = kernel.getSubShapes(shape, "face");
  for (const face of faces) {
    const data = kernel.surfaceData(face);
    if (data.kind !== "plane") continue;
    const d = data.normal;
    const dot = d.x * n.x + d.y * n.y + d.z * n.z;
    if (Math.abs(dot) > 0.999) return true;
  }
  return false;
}

function squareRing(): Array<{ x: number; y: number }> {
  return [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ];
}

function wireOnFrame(
  ring: Array<{ x: number; y: number }>,
  frame: PlaneFrame,
  closed: boolean,
) {
  const edges = [];
  const n = closed ? ring.length : ring.length - 1;
  for (let i = 0; i < n; i++) {
    const a = ring[i]!;
    const b = ring[closed ? (i + 1) % ring.length : i + 1]!;
    const aw = frameToWorld(frame, a.x, a.y, 0);
    const bw = frameToWorld(frame, b.x, b.y, 0);
    edges.push(kernel.makeLineEdge(aw, bw));
  }
  return kernel.makeWire(edges);
}

function loftSweepPipeHoleDoc() {
  let doc = createDefaultDocument("lshp");
  const layerId = doc.layers[0]!.id;
  doc = addEntity(doc, {
    id: "e-r1",
    type: "rect",
    layerId,
    origin: { x: 0, y: 0 },
    width: 10,
    height: 10,
  });
  doc = addEntity(doc, {
    id: "e-r2",
    type: "rect",
    layerId,
    origin: { x: 0, y: 0 },
    width: 10,
    height: 10,
  });
  doc = addEntity(doc, {
    id: "e-path",
    type: "line",
    layerId,
    start: { x: 0, y: 0 },
    end: { x: 20, y: 0 },
  });
  const sk1 = createSketchFeature(["e-r1"]);
  sk1.id = "feat-sk1";
  doc = addFeature(doc, sk1);
  const sk2 = createSketchFeature(["e-r2"]);
  sk2.id = "feat-sk2";
  doc = addFeature(doc, sk2);
  const loft = createLoftFeature(["feat-sk1", "feat-sk2"]);
  loft.id = "feat-loft";
  doc = addFeature(doc, loft);
  const sketch = createSketchFeature(["e-r1"]);
  sketch.id = "feat-sk";
  doc = addFeature(doc, sketch);
  const sweep = createSweepFeature("feat-sk", ["e-path"]);
  sweep.id = "feat-sw";
  doc = addFeature(doc, sweep);
  const pipe = createPipeFeature(["e-path"], 2);
  pipe.id = "feat-pipe";
  doc = addFeature(doc, pipe);
  const extrude = createExtrudeFeature("feat-sk", 5, "none");
  extrude.id = "feat-ex";
  doc = addFeature(doc, extrude);
  const hole = createHoleFeature("feat-ex", 8, 20, 0, 0, "top", 0);
  hole.id = "feat-hole";
  doc = addFeature(doc, hole);
  return { doc, loft, sweep, pipe, hole };
}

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

describe("OCCT custom sketch plane", () => {
  it("cut Ø10 × 5 mm on a 100×100×20 box top matches volume", async () => {
    const box = kernel.makeBox(100, 100, 20);
    const vol0 = kernel.getVolume(box);
    expect(vol0).toBeCloseTo(200_000, 3);
    const frame = topFrame(20);
    const cut = await extrudeRegionsOnKernel(kernel, {
      regions: regionsOf([circle("c", 50, 50, 5)]),
      plane: "top",
      offsetMm: 0,
      depthMm: 5,
      flip: true,
      op: "cut",
      target: box,
      placementMatrix: frameToMatrix(frame),
    });
    const expected = 100 * 100 * 20 - Math.PI * 25 * 5;
    withinPct(kernel.getVolume(cut.shape), expected, 0.1);
  });

  it("join 10×10 × 8 mm on a box top adds 800 mm³", async () => {
    const box = kernel.makeBox(40, 40, 10);
    const vol0 = kernel.getVolume(box);
    const joined = await extrudeRegionsOnKernel(kernel, {
      regions: regionsOf([rect("r", 0, 0, 10, 10)]),
      plane: "top",
      offsetMm: 0,
      depthMm: 8,
      op: "join",
      target: box,
      placementMatrix: frameToMatrix(topFrame(10)),
    });
    withinPct(kernel.getVolume(joined.shape) - vol0, 800, 0.5);
    expect(faceNormalMatches(joined.shape, { x: 0, y: 0, z: 1 })).toBe(true);
  });

  it("30° 3-point frame extrude has volume 800 and a face along n", async () => {
    const tilt = (30 * Math.PI) / 180;
    const built = frameFromThreePoints(
      { x: 0, y: 0, z: 0 },
      { x: 10, y: 0, z: 0 },
      { x: 0, y: Math.cos(tilt) * 10, z: Math.sin(tilt) * 10 },
    );
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const solid = await extrudeRegionsOnKernel(kernel, {
      regions: regionsOf([rect("r", 0, 0, 10, 10)]),
      plane: "top",
      offsetMm: 0,
      depthMm: 8,
      placementMatrix: frameToMatrix(built.frame),
    });
    withinPct(kernel.getVolume(solid.shape), 800, 0.5);
    expect(faceNormalMatches(solid.shape, built.frame.n)).toBe(true);
  });

  it("standard top layer extrude keeps the main hash and 10×20×5 volume", async () => {
    const { doc, extrude } = legacyHashDoc();
    expect(hashFeatureSolid(doc, extrude)).toBe(LEGACY_EXTRUDE_HASH);
    expect(sketchCustomFrameHashKey(doc, "feat-sk")).toBe("");
    const { shape } = await extrudeRegionsOnKernel(kernel, {
      regions: regionsOf([rect("r", 0, 0, 10, 20)]),
      plane: "top",
      offsetMm: 0,
      depthMm: 5,
    });
    expect(kernel.getVolume(shape)).toBeCloseTo(1000, 5);
  });

  it("old JSON fixture without frame rebuilds with the same hash", () => {
    const { doc, extrude } = legacyHashDoc();
    const json = JSON.parse(JSON.stringify(doc)) as typeof doc;
    expect(json.layers[0]!.frame).toBeUndefined();
    expect(hashFeatureSolid(json, extrude)).toBe(LEGACY_EXTRUDE_HASH);
  });

  it("custom-layer extrude appends a frame suffix and does not change legacy", () => {
    const { doc, extrude } = legacyHashDoc();
    const baseline = hashFeatureSolid(doc, extrude);
    expect(baseline).toBe(LEGACY_EXTRUDE_HASH);
    const layer = doc.layers[0]!;
    layer.plane = "custom";
    layer.frame = topFrame(20);
    const next = hashFeatureSolid(doc, extrude);
    expect(next).toBeTruthy();
    expect(next).not.toBe(LEGACY_EXTRUDE_HASH);
    expect(next!.startsWith(LEGACY_EXTRUDE_HASH)).toBe(true);
    expect(next).toContain(":frm:");
  });

  it("maps profile UV through a custom frame instead of Top", () => {
    const frame = topFrame(50);
    const p = profilePointToWorld(10, 4, "top", 0, frame);
    expect(p).toEqual({ x: 10, y: 4, z: 50 });
    const top = profilePointToWorld(10, 4, "top", 0);
    expect(top).toEqual({ x: 10, y: 4, z: 0 });
  });

  it("loft / sweep / pipe / hole keep principal-plane hashes", () => {
    const { doc, loft, sweep, pipe, hole } = loftSweepPipeHoleDoc();
    expect(hashFeatureSolid(doc, loft)).toBe(LEGACY_LOFT_HASH);
    expect(hashFeatureSolid(doc, sweep)).toBe(LEGACY_SWEEP_HASH);
    expect(hashFeatureSolid(doc, pipe)).toBe(LEGACY_PIPE_HASH);
    expect(hashFeatureSolid(doc, hole)).toBe(LEGACY_HOLE_HASH);
  });

  it("loft / sweep / pipe / hole append :frm: on a custom layer", () => {
    const { doc, loft, sweep, pipe, hole } = loftSweepPipeHoleDoc();
    const layer = doc.layers[0]!;
    layer.plane = "custom";
    layer.frame = topFrame(20);
    const loftH = hashFeatureSolid(doc, loft)!;
    const sweepH = hashFeatureSolid(doc, sweep)!;
    const pipeH = hashFeatureSolid(doc, pipe)!;
    expect(loftH.startsWith(LEGACY_LOFT_HASH)).toBe(true);
    expect(loftH).toContain(":frm:");
    expect(sweepH.startsWith(LEGACY_SWEEP_HASH)).toBe(true);
    expect(sweepH).toContain(":frm:");
    expect(pipeH.startsWith(LEGACY_PIPE_HASH)).toBe(true);
    expect(pipeH).toContain(":frm:");
    expect(hashFeatureSolid(doc, hole)).toBe(LEGACY_HOLE_HASH);
    const framed = createHoleFeature(
      "feat-ex",
      8,
      20,
      0,
      0,
      "top",
      0,
      topFrame(20),
    );
    framed.id = "feat-hole";
    const holeH = hashFeatureSolid(doc, framed)!;
    expect(holeH.startsWith(LEGACY_HOLE_HASH)).toBe(true);
    expect(holeH).toContain(":frm:");
    expect(holeH).not.toBe(LEGACY_HOLE_HASH);
  });

  it("loft between Top and a z=20 custom frame is a 10×10×20 prism", async () => {
    const w1 = wireOnFrame(squareRing(), topFrame(0), true);
    const w2 = wireOnFrame(squareRing(), topFrame(20), true);
    const shape = kernel.loft([w1, w2], true, false);
    withinPct(kernel.getVolume(shape), 2000, 0.5);
    const bb = kernel.getBoundingBox(shape);
    expect(bb.zmin).toBeCloseTo(0, 3);
    expect(bb.zmax).toBeCloseTo(20, 3);
  });

  it("pipe along a custom frame at z=50 does not sit on Top", async () => {
    const frame = topFrame(50);
    const spine = wireOnFrame(
      [
        { x: 0, y: 0 },
        { x: 20, y: 0 },
      ],
      frame,
      false,
    );
    const center = frameToWorld(frame, 0, 0, 0);
    const circle = kernel.makeCircleEdge(center, { x: 1, y: 0, z: 0 }, 2);
    const profile = kernel.makeWire([circle]);
    const shape = kernel.pipe(profile, spine);
    const bb = kernel.getBoundingBox(shape);
    expect(bb.zmin).toBeGreaterThan(47);
    expect(bb.zmax).toBeLessThan(53);
  });

  it("hole on a custom top frame cuts into a box from z=20", async () => {
    const box = kernel.makeBox(40, 40, 20);
    const vol0 = kernel.getVolume(box);
    const frame = topFrame(20);
    const center = frameToWorld(frame, 20, 20, 0);
    let cyl = kernel.makeCylinder(5, 10);
    cyl = kernel.rotate(
      cyl,
      { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } },
      Math.PI,
    );
    cyl = kernel.translate(cyl, center.x, center.y, center.z);
    const cut = kernel.cut(box, cyl);
    const expected = vol0 - Math.PI * 25 * 10;
    withinPct(kernel.getVolume(cut), expected, 0.5);
  });
});
