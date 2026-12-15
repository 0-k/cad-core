/**
 * L3 surface exits: ruled loft shell + thicken via face extrude; curvature hint.
 */
import { OcctKernel } from "occt-wasm";

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}

function closedWire(
  k: Awaited<ReturnType<typeof OcctKernel.init>>,
  pts: Array<{ x: number; y: number; z: number }>,
) {
  const edges = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    edges.push(k.makeLineEdge(a, b));
  }
  return k.makeWire(edges);
}

const k = await OcctKernel.init();

const wireA = closedWire(k, [
  { x: 0, y: 0, z: 0 },
  { x: 30, y: 0, z: 0 },
  { x: 30, y: 20, z: 0 },
  { x: 0, y: 20, z: 0 },
]);
const wireB = closedWire(k, [
  { x: 5, y: 5, z: 40 },
  { x: 25, y: 5, z: 40 },
  { x: 25, y: 25, z: 40 },
  { x: 5, y: 25, z: 40 },
]);

const shell = k.loft([wireA, wireB], false, true);
const faces = k.getSubShapes(shell, "face");
assert(faces.length >= 1, "loft surface has a face");

const face = faces[0]!;
const kind = k.surfaceType(face);
const uv = k.uvBounds(face);
const u = (uv.uMin + uv.uMax) / 2;
const v = (uv.vMin + uv.vMax) / 2;
const c = k.surfaceCurvature(face, u, v);
assert(Number.isFinite(c.gaussian), "gaussian curvature");
assert(Number.isFinite(c.mean), "mean curvature");
const flat =
  Math.abs(c.min) < 1e-9 &&
  Math.abs(c.max) < 1e-9 &&
  Math.abs(c.gaussian) < 1e-9;
const continuityHint =
  flat || kind === "plane"
    ? "planar"
    : Math.abs(c.gaussian) < 1e-6
      ? "G1"
      : "G2";

const data = k.surfaceData(face);
let nx = 0;
let ny = 0;
let nz = 1;
if (data.kind === "plane") {
  nx = data.normal.x;
  ny = data.normal.y;
  nz = data.normal.z;
}
const nLen = Math.hypot(nx, ny, nz) || 1;
const t = 2;
const thick = k.extrude(face, (nx / nLen) * t, (ny / nLen) * t, (nz / nLen) * t);
const bb = k.getBoundingBox(thick);
assert(bb.zmax - bb.zmin > 40, `thickened extent z=${bb.zmax - bb.zmin}`);

const path = k.makeWire([
  k.makeLineEdge({ x: 0, y: 0, z: 0 }, { x: 40, y: 0, z: 0 }),
  k.makeLineEdge({ x: 40, y: 0, z: 0 }, { x: 80, y: 10, z: 0 }),
]);
const extrudeSurf = k.extrude(path, 0, 0, 25);
const eFaces = k.getSubShapes(extrudeSurf, "face");
assert(eFaces.length >= 1, "extrude surface face");

console.log("occt surface selftest: ok", {
  kind,
  continuityHint,
  gaussian: c.gaussian,
});
