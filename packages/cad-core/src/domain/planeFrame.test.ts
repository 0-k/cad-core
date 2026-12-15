import { describe, expect, it } from "vitest";
import {
  frameFromFace,
  frameFromThreePoints,
  frameHashKey,
  frameToMatrix,
  frameToWorld,
  isValidFrame,
  principalPlaneFrame,
  remapTopMeshToFrame,
  vecCross,
  vecDot,
  vecLen,
  type PlaneFrame,
} from "./planeFrame";

function v(x: number, y: number, z: number) {
  return { x, y, z };
}

function closeVec(
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
  digits = 6,
) {
  expect(a.x).toBeCloseTo(b.x, digits);
  expect(a.y).toBeCloseTo(b.y, digits);
  expect(a.z).toBeCloseTo(b.z, digits);
}

function applyMatrix(m: number[], p: { x: number; y: number; z: number }) {
  return {
    x: m[0]! * p.x + m[1]! * p.y + m[2]! * p.z + m[3]!,
    y: m[4]! * p.x + m[5]! * p.y + m[6]! * p.z + m[7]!,
    z: m[8]! * p.x + m[9]! * p.y + m[10]! * p.z + m[11]!,
  };
}

describe("frameFromThreePoints", () => {
  it("XY points give n = +Z and a right-handed frame", () => {
    const r = frameFromThreePoints(v(0, 0, 0), v(1, 0, 0), v(0, 1, 0));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    closeVec(r.frame.origin, v(0, 0, 0));
    closeVec(r.frame.u, v(1, 0, 0));
    closeVec(r.frame.n, v(0, 0, 1));
    closeVec(r.frame.v, v(0, 1, 0));
    expect(isValidFrame(r.frame)).toBe(true);
    expect(vecDot(vecCross(r.frame.u, r.frame.v), r.frame.n)).toBeCloseTo(
      1,
      6,
    );
  });

  it("reversed point order gives n = −Z", () => {
    const r = frameFromThreePoints(v(0, 0, 0), v(1, 0, 0), v(0, -1, 0));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    closeVec(r.frame.n, v(0, 0, -1));
    expect(isValidFrame(r.frame)).toBe(true);
  });

  it("rejects collinear points with a reason", () => {
    const r = frameFromThreePoints(v(0, 0, 0), v(1, 0, 0), v(2, 0, 0));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error.toLowerCase()).toContain("collinear");
  });

  it("rejects near-duplicate points with a reason", () => {
    const r = frameFromThreePoints(v(0, 0, 0), v(1e-12, 0, 0), v(0, 1, 0));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error.toLowerCase()).toMatch(/close|distinct/);
  });
});

describe("frameToMatrix / frameToWorld", () => {
  const frame: PlaneFrame = {
    origin: v(10, 20, 30),
    u: v(1, 0, 0),
    v: v(0, 1, 0),
    n: v(0, 0, 1),
  };

  it("maps local (1,0,0),(0,1,0),(0,0,1) to u,v,n and origin", () => {
    const m = frameToMatrix(frame);
    closeVec(applyMatrix(m, v(0, 0, 0)), frame.origin);
    closeVec(applyMatrix(m, v(1, 0, 0)), v(11, 20, 30));
    closeVec(applyMatrix(m, v(0, 1, 0)), v(10, 21, 30));
    closeVec(applyMatrix(m, v(0, 0, 1)), v(10, 20, 31));
  });

  it("round-trips frameToWorld", () => {
    closeVec(frameToWorld(frame, 2, 3, 4), v(12, 23, 34));
    const tilted = frameFromThreePoints(v(0, 0, 0), v(1, 0, 0), v(0, 1, 1));
    expect(tilted.ok).toBe(true);
    if (!tilted.ok) return;
    const w = frameToWorld(tilted.frame, 2, 0, 0);
    closeVec(w, v(2, 0, 0));
    const nPt = frameToWorld(tilted.frame, 0, 0, 1);
    closeVec(nPt, tilted.frame.n);
  });

  it("remapTopMeshToFrame matches frameToWorld per vertex", () => {
    const pos = new Float32Array([1, 2, 3, 0, 0, 0]);
    const out = remapTopMeshToFrame(pos, frame);
    closeVec({ x: out[0]!, y: out[1]!, z: out[2]! }, v(11, 22, 33));
    closeVec({ x: out[3]!, y: out[4]!, z: out[5]! }, frame.origin);
  });
});

describe("frameFromFace outward normal", () => {
  const occt: PlaneFrame = {
    origin: v(0, 0, 20),
    u: v(1, 0, 0),
    v: v(0, 1, 0),
    n: v(0, 0, -1),
  };

  it("flips a reversed OCCT normal to the mesh/hit hint", () => {
    const r = frameFromFace(occt, v(0, 0, 1), v(0, 0, 20));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    closeVec(r.frame.n, v(0, 0, 1));
    expect(isValidFrame(r.frame)).toBe(true);
    expect(vecDot(vecCross(r.frame.u, r.frame.v), r.frame.n)).toBeGreaterThan(
      0.99,
    );
  });

  it("keeps n when the hint already matches", () => {
    const aligned: PlaneFrame = { ...occt, n: v(0, 0, 1) };
    const r = frameFromFace(aligned, v(0, 0, 1), v(5, 6, 20));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    closeVec(r.frame.n, v(0, 0, 1));
    closeVec(r.frame.origin, v(5, 6, 20));
  });

  it("uses the longest-edge U hint when given", () => {
    const r = frameFromFace(occt, v(0, 0, 1), v(0, 0, 20), v(0, 1, 0));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    closeVec(r.frame.u, v(0, 1, 0));
    closeVec(r.frame.n, v(0, 0, 1));
    closeVec(r.frame.v, v(-1, 0, 0));
  });
});

describe("isValidFrame", () => {
  it("rejects a left-handed (mirrored) frame", () => {
    expect(
      isValidFrame({
        origin: v(0, 0, 0),
        u: v(1, 0, 0),
        v: v(0, 1, 0),
        n: v(0, 0, -1),
      }),
    ).toBe(false);
  });

  it("principal top frame is valid", () => {
    expect(isValidFrame(principalPlaneFrame("top", 12))).toBe(true);
    expect(vecLen(principalPlaneFrame("top", 12).origin)).toBeCloseTo(12, 6);
  });

  it("hash key is stable after rounding", () => {
    const a = frameHashKey({
      origin: v(1 / 3, 0, 0),
      u: v(1, 0, 0),
      v: v(0, 1, 0),
      n: v(0, 0, 1),
    });
    const b = frameHashKey({
      origin: v(0.3333333333, 0, 0),
      u: v(1, 0, 0),
      v: v(0, 1, 0),
      n: v(0, 0, 1),
    });
    expect(a).toBe(b);
  });
});
