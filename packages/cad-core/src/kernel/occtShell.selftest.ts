/**
 * OCCT shell exits: closed inward/outward volumes; open-face thick solid;
 * failed shell does not destroy the prior body.
 */
import { OcctKernel } from "occt-wasm";
import { faceKeyFromHash } from "../domain/topology";
import {
  FACE_HASH_BOUND,
  shellOffsetMm,
  shellSolid,
  volumeCm3,
} from "./occtGeometry";

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}

const k = await OcctKernel.init();

{
  const box = k.makeBox(60, 40, 20);
  const hollow = await shellSolid(k, box, 2);
  const cm3 = volumeCm3(k.getVolume(hollow));
  assert(Math.abs(cm3 - 15.74) < 0.05, `closed inward volume ${cm3}`);
  console.log("closed inward 2 mm: ok", { cm3 });
}

{
  const box = k.makeBox(60, 40, 20);
  const grown = await shellSolid(k, box, 2, { direction: "outward" });
  const cm3 = volumeCm3(k.getVolume(grown));
  // Outer 64×44×24 minus inner 60×40×20 = 19.584 cm³
  assert(Math.abs(cm3 - 19.584) < 0.08, `closed outward volume ${cm3}`);
  const bb = k.getBoundingBox(grown);
  assert(Math.abs(bb.xmax - bb.xmin - 64) < 1e-3, `outward width ${bb.xmax - bb.xmin}`);
  console.log("closed outward 2 mm: ok", { cm3, xmin: bb.xmin, xmax: bb.xmax });
}

{
  const box = k.makeBox(60, 40, 20);
  const faces = k.getSubShapes(box, "face");
  const hashes = k.subShapeHashes(box, "face", FACE_HASH_BOUND);
  let topIndex = -1;
  for (let i = 0; i < faces.length; i++) {
    const data = k.surfaceData(faces[i]!);
    if (data.kind !== "plane") continue;
    if (Math.abs(data.normal.z - 1) > 1e-6) continue;
    if (Math.abs(data.location.z - 20) < 1e-3) {
      topIndex = i;
      break;
    }
  }
  assert(topIndex >= 0, "found top face");
  const faceKey = faceKeyFromHash(hashes[topIndex]!);
  const cup = await shellSolid(k, box, 2, {
    direction: "inward",
    openFaceKeys: [faceKey],
  });
  const cm3 = volumeCm3(k.getVolume(cup));
  // Open-top 2 mm walls: 48 − 56×36×18/1000 = 11.712 cm³
  assert(Math.abs(cm3 - 11.712) < 0.2, `open-top inward volume ${cm3}`);
  assert(shellOffsetMm(2, "inward") < 0, "inward offset is negative");
  console.log("open-top inward 2 mm: ok", { faceKey, cm3 });
}

{
  const box = k.makeBox(60, 40, 20);
  const edges = k.getSubShapes(box, "edge");
  const filleted = k.fillet(box, edges, 1);
  const drill = k.translate(k.makeCylinder(5, 22), 30, 20, 0);
  const holed = k.cut(filleted, drill);
  const holeVol = k.getVolume(holed);
  let failed = false;
  try {
    await shellSolid(k, holed, 2);
  } catch {
    failed = true;
  }
  assert(failed, "expected closed shell of filleted+holed box to fail");
  assert(Math.abs(k.getVolume(holed) - holeVol) < 1e-6, "prior body intact");
  console.log("failed shell keeps prior body: ok");
}

console.log("occt shell selftest: ok");
