/**
 * Geometry regressions: volumes + multi-body STEP (occt-wasm in Node).
 */
import { OcctKernel } from "occt-wasm";
import { beforeAll, describe, expect, it } from "vitest";
import {
  countSolidsInStep,
  exportNamedSolidsGlb,
  exportNamedSolidsStep,
  shellSolid,
  volumeCm3,
} from "./occtGeometry";

let kernel: OcctKernel;

beforeAll(async () => {
  kernel = await OcctKernel.init();
}, 120_000);

describe("geometry regressions (occt-wasm)", () => {
  it("box 60×40×20 = 48.00 cm³", () => {
    const box = kernel.makeBox(60, 40, 20);
    expect(volumeCm3(kernel.getVolume(box))).toBeCloseTo(48.0, 2);
  });

  it("box with Ø10 through hole = 46.43 cm³", () => {
    const box = kernel.makeBox(60, 40, 20);
    const drill = kernel.translate(kernel.makeCylinder(5, 20), 30, 20, 0);
    const cut = kernel.cut(box, drill);
    expect(volumeCm3(kernel.getVolume(cut))).toBeCloseTo(46.43, 2);
  });

  it("closed 2 mm shell of 60×40×20 = 15.74 cm³ (hollow, not inner core)", async () => {
    const box = kernel.makeBox(60, 40, 20);
    const hollow = await shellSolid(kernel, box, 2);
    const cm3 = volumeCm3(kernel.getVolume(hollow));
    expect(cm3).toBeCloseTo(15.74, 2);
    // Empty-face OCCT shell() returns the 32.26 cm³ inner core — reject that.
    expect(cm3).not.toBeCloseTo(32.26, 2);
  });

  it("closed outward 2 mm shell of 60×40×20 = 19.58 cm³", async () => {
    const box = kernel.makeBox(60, 40, 20);
    const grown = await shellSolid(kernel, box, 2, { direction: "outward" });
    expect(volumeCm3(kernel.getVolume(grown))).toBeCloseTo(19.584, 2);
    const bb = kernel.getBoundingBox(grown);
    expect(bb.xmax - bb.xmin).toBeCloseTo(64, 3);
    expect(bb.xmin).toBeCloseTo(-2, 3);
  });

  it("open-top inward 2 mm shell uses face keys", async () => {
    const box = kernel.makeBox(60, 40, 20);
    const faces = kernel.getSubShapes(box, "face");
    const hashes = kernel.subShapeHashes(box, "face", 0x7fffffff);
    let topIndex = -1;
    for (let i = 0; i < faces.length; i++) {
      const data = kernel.surfaceData(faces[i]!);
      if (data.kind !== "plane") continue;
      if (Math.abs(data.normal.z - 1) > 1e-6) continue;
      if (Math.abs(data.location.z - 20) < 1e-3) {
        topIndex = i;
        break;
      }
    }
    expect(topIndex).toBeGreaterThanOrEqual(0);
    const cup = await shellSolid(kernel, box, 2, {
      direction: "inward",
      openFaceKeys: [String(hashes[topIndex]! >>> 0)],
    });
    // Open-top walls: 48 − 56×36×18/1000 = 11.712 cm³
    expect(volumeCm3(kernel.getVolume(cup))).toBeCloseTo(11.712, 1);
  });

  it("two-body STEP export contains 2 named solids", () => {
    const a = kernel.makeBox(10, 10, 10);
    const b = kernel.translate(kernel.makeBox(8, 8, 8), 20, 0, 0);
    const step = exportNamedSolidsStep(kernel, [
      { name: "BodyA", shape: a },
      { name: "BodyB", shape: b },
    ]);
    expect(countSolidsInStep(kernel, step)).toBe(2);
    expect(step).toContain("BodyA");
    expect(step).toContain("BodyB");
  });

  it("glTF (.glb) export of two bodies is a GLB", () => {
    const a = kernel.makeBox(10, 10, 10);
    const b = kernel.translate(kernel.makeBox(8, 8, 8), 20, 0, 0);
    const glb = exportNamedSolidsGlb(kernel, [
      { name: "BodyA", shape: a },
      { name: "BodyB", shape: b },
    ]);
    expect(glb.byteLength).toBeGreaterThan(100);
    expect(
      String.fromCharCode(glb[0]!, glb[1]!, glb[2]!, glb[3]!),
    ).toBe("glTF");
  });

  it("fillet → through hole → closed shell: failed shell still exports previous body", async () => {
    const box = kernel.makeBox(60, 40, 20);
    const edges = kernel.getSubShapes(box, "edge");
    const filleted = kernel.fillet(box, edges, 1);
    const drill = kernel.translate(kernel.makeCylinder(5, 22), 30, 20, 0);
    const holed = kernel.cut(filleted, drill);
    const holeVol = kernel.getVolume(holed);
    expect(holeVol).toBeGreaterThan(0);

    let shellFailed = false;
    try {
      await shellSolid(kernel, holed, 2);
    } catch {
      shellFailed = true;
    }
    expect(shellFailed).toBe(true);

    const step = exportNamedSolidsStep(kernel, [
      { name: "LastGood", shape: holed },
    ]);
    expect(countSolidsInStep(kernel, step)).toBe(1);
    expect(step).toContain("LastGood");
    expect(kernel.getVolume(holed)).toBeCloseTo(holeVol, 5);
  });
});
