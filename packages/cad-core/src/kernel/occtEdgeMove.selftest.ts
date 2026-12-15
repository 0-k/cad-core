/**
 * L2 exit: move top-front edge of a box +Y by 5 → ymax 25, volume 7500.
 * Mirrors worker-safe path (curveData + COM fill, no containsPoint).
 */
import { OcctKernel } from "occt-wasm";
import { faceKeyFromHash } from "../domain/topology";

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}

const FACE_HASH_BOUND = 0x7fffffff;

const k = await OcctKernel.init();
const box = k.makeBox(10, 20, 30);
const edges = k.getSubShapes(box, "edge");
const hashes = k.subShapeHashes(box, "edge", FACE_HASH_BOUND);

let edgeIndex = -1;
for (let i = 0; i < edges.length; i++) {
  const cd = k.curveData(edges[i]!);
  if (cd.kind !== "line") continue;
  const len = k.curveLength(edges[i]!);
  const d = cd.direction;
  const dLen = Math.hypot(d.x, d.y, d.z) || 1;
  const p0 = {
    x: cd.point.x + (d.x / dLen) * cd.first,
    y: cd.point.y + (d.y / dLen) * cd.first,
    z: cd.point.z + (d.z / dLen) * cd.first,
  };
  const p1 = {
    x: cd.point.x + (d.x / dLen) * (cd.first + (cd.last - cd.first || len)),
    y: cd.point.y + (d.y / dLen) * (cd.first + (cd.last - cd.first || len)),
    z: cd.point.z + (d.z / dLen) * (cd.first + (cd.last - cd.first || len)),
  };
  const mid = {
    x: (p0.x + p1.x) / 2,
    y: (p0.y + p1.y) / 2,
    z: (p0.z + p1.z) / 2,
  };
  if (Math.abs(mid.z - 30) < 1e-3 && Math.abs(mid.y - 20) < 1e-3) {
    edgeIndex = i;
    break;
  }
}
assert(edgeIndex >= 0, "found top-front edge");
const edgeKey = faceKeyFromHash(hashes[edgeIndex]!);
const edge = edges[edgeIndex]!;
const cd = k.curveData(edge);
assert(cd.kind === "line", "line edge");
const len = k.curveLength(edge);
const d = cd.direction;
const dLen = Math.hypot(d.x, d.y, d.z) || 1;
const span = cd.last - cd.first || len;
const p0 = {
  x: cd.point.x + (d.x / dLen) * cd.first,
  y: cd.point.y + (d.y / dLen) * cd.first,
  z: cd.point.z + (d.z / dLen) * cd.first,
};
const p1 = {
  x: cd.point.x + (d.x / dLen) * (cd.first + span),
  y: cd.point.y + (d.y / dLen) * (cd.first + span),
  z: cd.point.z + (d.z / dLen) * (cd.first + span),
};
const mid = {
  x: (p0.x + p1.x) / 2,
  y: (p0.y + p1.y) / 2,
  z: (p0.z + p1.z) / 2,
};
const delta = { x: 0, y: 5, z: 0 };
const tx = p1.x - p0.x;
const ty = p1.y - p0.y;
const tz = p1.z - p0.z;
let fx = ty * delta.z - tz * delta.y;
let fy = tz * delta.x - tx * delta.z;
let fz = tx * delta.y - ty * delta.x;
let fLen = Math.hypot(fx, fy, fz) || 1;
fx /= fLen;
fy /= fLen;
fz /= fLen;
const com = k.getCenterOfMass(box);
const toCom = { x: com.x - mid.x, y: com.y - mid.y, z: com.z - mid.z };
if (fx * toCom.x + fy * toCom.y + fz * toCom.z < 0) {
  fx = -fx;
  fy = -fy;
  fz = -fz;
}
const bb0 = k.getBoundingBox(box);
const sx = bb0.xmax - bb0.xmin;
const sy = bb0.ymax - bb0.ymin;
const sz = bb0.zmax - bb0.zmin;
const extent = Math.max(
  Math.abs(fx) * sx + Math.abs(fy) * sy + Math.abs(fz) * sz,
  5,
);
const ribbon = k.extrude(edge, delta.x, delta.y, delta.z);
const wedge = k.extrude(ribbon, fx * extent, fy * extent, fz * extent);
const outward = delta.x * toCom.x + delta.y * toCom.y + delta.z * toCom.z < 0;
const grown = outward ? k.fuse(box, wedge) : k.cut(box, wedge);
const bb = k.getBoundingBox(grown);
const vol = k.getVolume(grown);
assert(Math.abs(bb.ymax - 25) < 1e-6, `ymax ${bb.ymax}`);
assert(Math.abs(vol - 7500) < 1e-3, `vol ${vol}`);
assert(
  hashes.findIndex((h) => (h >>> 0) === (Number(edgeKey) >>> 0)) === edgeIndex,
  "edgeKey",
);

console.log("occt edge move selftest: ok", { edgeKey, ymax: bb.ymax, vol });
