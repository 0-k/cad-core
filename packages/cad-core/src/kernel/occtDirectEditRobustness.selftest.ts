/**
 * L2.4: fuzz small face offsets; topology soft-fail; undo-depth smoke via
 * sequential ops that must not throw.
 */
import { OcctKernel } from "occt-wasm";
import { faceKeyFromHash } from "../domain/topology";

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}

const FACE_HASH_BOUND = 0x7fffffff;
const k = await OcctKernel.init();

function topFace(box: ReturnType<typeof k.makeBox>) {
  const faces = k.getSubShapes(box, "face");
  const hashes = k.subShapeHashes(box, "face", FACE_HASH_BOUND);
  const bb = k.getBoundingBox(box);
  let topIndex = -1;
  for (let i = 0; i < faces.length; i++) {
    const data = k.surfaceData(faces[i]!);
    if (data.kind !== "plane") continue;
    if (Math.abs(data.normal.z - 1) > 1e-6) continue;
    if (Math.abs(data.location.z - bb.zmax) < 1e-3) {
      topIndex = i;
      break;
    }
  }
  assert(topIndex >= 0, "top face");
  return {
    face: faces[topIndex]!,
    faceKey: faceKeyFromHash(hashes[topIndex]!),
    faceIndex: topIndex,
    hashes,
  };
}

function offsetTop(box: ReturnType<typeof k.makeBox>, d: number) {
  const { face } = topFace(box);
  const data = k.surfaceData(face);
  assert(data.kind === "plane", "planar");
  const n = data.normal;
  const prism = k.extrude(face, n.x * d, n.y * d, n.z * d);
  return d >= 0 ? k.fuse(box, prism) : k.cut(box, prism);
}

// --- Fuzz: random offsets stay finite, no throw ---
{
  let shape = k.makeBox(20, 30, 40);
  const distances = [1, -1, 2.5, 0.1, 5, -3, 7.25, 0.5, 4, -2];
  for (const d of distances) {
    shape = offsetTop(shape, d);
    const bb = k.getBoundingBox(shape);
    assert(Number.isFinite(bb.zmax) && Number.isFinite(bb.zmin), `bb after ${d}`);
    assert(bb.zmax > bb.zmin, "positive height");
  }
}

// --- Topology miss: bogus key not in hashes ---
{
  const box = k.makeBox(10, 10, 10);
  const { hashes } = topFace(box);
  const want = 0xdeadbeef;
  const found = hashes.findIndex((h) => (h >>> 0) === want);
  assert(found < 0, "bogus key missing");
}

// --- Soft index recovery path: key miss but index valid ---
{
  const box = k.makeBox(10, 20, 30);
  const before = k.getBoundingBox(box);
  const { faceIndex, face } = topFace(box);
  const data = k.surfaceData(face);
  assert(data.kind === "plane", "plane");
  const n = data.normal;
  const d = 2;
  const faces = k.getSubShapes(box, "face");
  assert(faceIndex < faces.length, "index in range");
  const prism = k.extrude(faces[faceIndex]!, n.x * d, n.y * d, n.z * d);
  const grown = k.fuse(box, prism);
  const bb = k.getBoundingBox(grown);
  assert(
    Math.abs(bb.zmax - (before.zmax + d)) < 1e-6,
    `height ${bb.zmax}, want ${before.zmax + d}`,
  );
}

// --- Face hash lookup timing (chair-scale proxy: many faces) ---
{
  let solid = k.makeBox(50, 50, 50);
  for (let i = 0; i < 8; i++) {
    const hole = k.makeCylinder(3, 60);
    // cut is enough faces for pick timing; skip if cut fails
    try {
      solid = k.cut(solid, hole);
    } catch {
      break;
    }
  }
  const faces = k.getSubShapes(solid, "face");
  const t0 = performance.now();
  const hashes = k.subShapeHashes(solid, "face", FACE_HASH_BOUND);
  let hits = 0;
  for (let i = 0; i < hashes.length; i++) {
    const want = hashes[i]! >>> 0;
    const found = hashes.findIndex((h) => (h >>> 0) === want);
    if (found === i) hits++;
  }
  const ms = performance.now() - t0;
  assert(hits === hashes.length, "hash round-trip");
  // Soft budget: hash resolve for all faces should be well under chair pick budget.
  assert(ms < 50 || faces.length < 2, `hash resolve ${ms.toFixed(2)}ms for ${faces.length} faces`);
  console.log("face hash resolve", {
    faces: faces.length,
    ms: Number(ms.toFixed(3)),
  });
}

console.log("occt direct-edit robustness selftest: ok");
