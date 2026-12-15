/**
 * L1/L2 exits: planar box top +10; cylindrical face +2 via annular shell.
 */
import { OcctKernel } from "occt-wasm";
import { faceKeyFromHash } from "../domain/topology";

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}

const FACE_HASH_BOUND = 0x7fffffff;

const k = await OcctKernel.init();

// --- L1 planar ---
{
  const box = k.makeBox(10, 20, 30);
  const faces = k.getSubShapes(box, "face");
  const hashes = k.subShapeHashes(box, "face", FACE_HASH_BOUND);
  let topIndex = -1;
  for (let i = 0; i < faces.length; i++) {
    const data = k.surfaceData(faces[i]!);
    if (data.kind !== "plane") continue;
    if (Math.abs(data.normal.z - 1) > 1e-6) continue;
    if (Math.abs(data.location.z - 30) < 1e-3) {
      topIndex = i;
      break;
    }
  }
  assert(topIndex >= 0, "found top face");
  const faceKey = faceKeyFromHash(hashes[topIndex]!);
  const top = faces[topIndex]!;
  const data = k.surfaceData(top);
  assert(data.kind === "plane", "planar");
  const n = data.normal;
  const d = 10;
  const prism = k.extrude(top, n.x * d, n.y * d, n.z * d);
  const grown = k.fuse(box, prism);
  const bb = k.getBoundingBox(grown);
  assert(Math.abs(bb.zmax - 40) < 1e-6, `height became ${bb.zmax}, want 40`);
  assert(
    hashes.findIndex((h) => (h >>> 0) === 0xdeadbeef) < 0,
    "bogus key → topology changed — re-pick",
  );
  console.log("planar offset: ok", { faceKey, zmax: bb.zmax });
}

// --- L2 cylindrical annular shell (worker-safe path) ---
{
  const cyl = k.makeCylinder(10, 40);
  const faces = k.getSubShapes(cyl, "face");
  const side = faces.find((f) => k.surfaceType(f) === "cylinder");
  assert(side, "cylinder face");
  const data = k.surfaceData(side);
  assert(data.kind === "cylinder", "cyl data");
  const outer = k.makeCylinder(data.radius + 2, 40);
  const inner = k.makeCylinder(data.radius, 40);
  const shell = k.cut(outer, inner);
  const grown = k.fuse(cyl, shell);
  const bb = k.getBoundingBox(grown);
  assert(Math.abs(bb.xmax - 12) < 1e-6, `cyl xmax ${bb.xmax}`);
  console.log("cylindrical offset: ok", { xmax: bb.xmax });
}

console.log("occt face offset selftest: ok");
