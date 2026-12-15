import { describe, expect, it } from "vitest";
import { prismAlongNormal } from "./extrudeSpan";

describe("prismAlongNormal", () => {
  it("positive starts at the sketch plane", () => {
    expect(
      prismAlongNormal({ planeOffsetMm: 0, depthMm: 16 }),
    ).toEqual({ z0: 0, depth: 16 });
    expect(
      prismAlongNormal({ planeOffsetMm: 5, depthMm: 16 }),
    ).toEqual({ z0: 5, depth: 16 });
  });

  it("positive + flip starts at plane − depth", () => {
    expect(
      prismAlongNormal({ planeOffsetMm: 0, depthMm: 16, flip: true }),
    ).toEqual({ z0: -16, depth: 16 });
    expect(
      prismAlongNormal({ planeOffsetMm: 5, depthMm: 16, flip: true }),
    ).toEqual({ z0: -11, depth: 16 });
  });

  it("midplane is ±depth/2 about the sketch plane", () => {
    expect(
      prismAlongNormal({
        planeOffsetMm: 0,
        depthMm: 20,
        direction: "midplane",
      }),
    ).toEqual({ z0: -10, depth: 20 });
  });

  it("flip x midplane occupies the same extent about the sketch plane", () => {
    const a = prismAlongNormal({
      planeOffsetMm: 0,
      depthMm: 20,
      direction: "midplane",
    });
    const b = prismAlongNormal({
      planeOffsetMm: 0,
      depthMm: 20,
      direction: "midplane",
      flip: true,
    });
    expect(a).toEqual({ z0: -10, depth: 20 });
    expect(b).toEqual(a);
    const shifted = prismAlongNormal({
      planeOffsetMm: 8,
      depthMm: 20,
      direction: "midplane",
    });
    const shiftedFlip = prismAlongNormal({
      planeOffsetMm: 8,
      depthMm: 20,
      direction: "midplane",
      flip: true,
    });
    expect(shifted).toEqual({ z0: -2, depth: 20 });
    expect(shiftedFlip).toEqual(shifted);
  });

  it("two-direction is +depth and −depth2 about the sketch plane", () => {
    expect(
      prismAlongNormal({
        planeOffsetMm: 0,
        depthMm: 10,
        depth2Mm: 5,
        direction: "twoDir",
      }),
    ).toEqual({ z0: -5, depth: 15 });
  });

  it("flip x two-direction swaps the two sides about the sketch plane", () => {
    const a = prismAlongNormal({
      planeOffsetMm: 0,
      depthMm: 10,
      depth2Mm: 5,
      direction: "twoDir",
    });
    const b = prismAlongNormal({
      planeOffsetMm: 0,
      depthMm: 10,
      depth2Mm: 5,
      direction: "twoDir",
      flip: true,
    });
    expect(a).toEqual({ z0: -5, depth: 15 });
    expect(b).toEqual({ z0: -10, depth: 15 });
    const shifted = prismAlongNormal({
      planeOffsetMm: 4,
      depthMm: 10,
      depth2Mm: 5,
      direction: "twoDir",
      flip: true,
    });
    expect(shifted).toEqual({ z0: -6, depth: 15 });
  });
});
