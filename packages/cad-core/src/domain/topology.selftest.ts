import {
  faceFrameFromSurfaceData,
  faceHashForTriangle,
  faceKeyFromHash,
  isPlanarSurfaceKind,
} from "./topology";

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}

assert(isPlanarSurfaceKind("plane"), "plane is planar");
assert(!isPlanarSurfaceKind("cylinder"), "cylinder not planar");

const groups = Int32Array.from([0, 2, 42, 2, 4, 99]);
assert(faceHashForTriangle(groups, 0) === 42, "tri 0 → 42");
assert(faceHashForTriangle(groups, 1) === 42, "tri 1 → 42");
assert(faceHashForTriangle(groups, 3) === 99, "tri 3 → 99");
assert(faceHashForTriangle(groups, 9) === null, "miss");
assert(faceKeyFromHash(42) === "42", "key");

// occt-wasm meshShape stores [indexStart, indexCount, hash] (×3).
const occtGroups = Int32Array.from([0, 6, 42, 6, 6, 99]);
assert(faceHashForTriangle(occtGroups, 0, 4) === 42, "index-unit tri 0");
assert(faceHashForTriangle(occtGroups, 2, 4) === 99, "index-unit tri 2");

const frame = faceFrameFromSurfaceData({
  kind: "plane",
  normal: { x: 0, y: 0, z: 1 },
  location: { x: 0, y: 0, z: 10 },
  xDirection: { x: 1, y: 0, z: 0 },
  isDirect: true,
});
assert(frame, "frame");
assert(Math.abs(frame.n.z - 1) < 1e-9, "+Z normal");
assert(Math.abs(frame.origin.z - 10) < 1e-9, "origin z");

console.log("topology selftest: ok");
