import { describe, expect, it } from "vitest";
import {
  DEFAULT_VIEW_DIR,
  DEFAULT_VIEW_UP,
  ISO_CORNERS,
  VIEW_PRESET_IDS,
  applyZUpOrbit,
  clampIsoCorner,
  dot3,
  length3,
  nextIsoCorner,
  orbitOffsetZUp,
  viewDirection,
  viewRight,
  viewUp,
} from "./viewPresets";

const EPS = 1e-12;

describe("viewPresets", () => {
  it("every preset direction is unit length with the expected sign pattern", () => {
    const signs: Record<
      (typeof VIEW_PRESET_IDS)[number],
      { x: number; y: number; z: number }
    > = {
      iso: { x: 1, y: -1, z: 1 },
      front: { x: 0, y: -1, z: 0 },
      back: { x: 0, y: 1, z: 0 },
      left: { x: -1, y: 0, z: 0 },
      right: { x: 1, y: 0, z: 0 },
      top: { x: 0, y: 0, z: 1 },
      bottom: { x: 0, y: 0, z: -1 },
    };
    for (const id of VIEW_PRESET_IDS) {
      const d = viewDirection(id, 0);
      expect(length3(d)).toBeCloseTo(1, 12);
      const s = signs[id];
      if (s.x === 0) expect(Math.abs(d.x)).toBeLessThan(EPS);
      else expect(Math.sign(d.x)).toBe(s.x);
      if (s.y === 0) expect(Math.abs(d.y)).toBeLessThan(EPS);
      else expect(Math.sign(d.y)).toBe(s.y);
      if (s.z === 0) expect(Math.abs(d.z)).toBeLessThan(EPS);
      else expect(Math.sign(d.z)).toBe(s.z);
    }
  });

  it("true isometric has equal |X|, |Y|, |Z| foreshortening", () => {
    for (let i = 0; i < 4; i++) {
      const d = viewDirection("iso", i);
      expect(Math.abs(Math.abs(d.x) - Math.abs(d.y))).toBeLessThan(EPS);
      expect(Math.abs(Math.abs(d.x) - Math.abs(d.z))).toBeLessThan(EPS);
      expect(length3(d)).toBeCloseTo(1, 12);
    }
    // Legacy 3/4 framing is intentionally not true iso.
    const legacy = DEFAULT_VIEW_DIR;
    expect(
      Math.abs(Math.abs(legacy.x) - Math.abs(legacy.y)),
    ).toBeGreaterThan(1e-6);
  });

  it("Top/Bottom up vectors are not parallel to the view direction", () => {
    for (const id of ["top", "bottom"] as const) {
      const d = viewDirection(id);
      const up = viewUp(id);
      expect(Math.abs(dot3(d, up))).toBeLessThan(1e-9);
      expect(length3(up)).toBeCloseTo(1, 12);
      const right = viewRight(d, up);
      expect(length3(right)).toBeCloseTo(1, 12);
      expect(Math.abs(dot3(right, d))).toBeLessThan(1e-9);
    }
  });

  it("iso corners cycle in order and wrap", () => {
    let i = 0;
    const seen: number[][] = [];
    for (let n = 0; n < 4; n++) {
      const d = viewDirection("iso", i);
      seen.push([d.x, d.y, d.z]);
      expect(d).toEqual(ISO_CORNERS[n]);
      i = nextIsoCorner(i);
    }
    expect(i).toBe(0);
    expect(nextIsoCorner(3)).toBe(0);
    expect(clampIsoCorner(7)).toBe(3);
    const unique = new Set(seen.map((p) => p.map((n) => n.toFixed(8)).join(",")));
    expect(unique.size).toBe(4);
  });

  it("Z-up orbit is a turntable: horizontal drag keeps height", () => {
    const start = viewDirection("iso", 0);
    const moved = orbitOffsetZUp(start.x, start.y, start.z, 0.4, 0);
    expect(moved.z).toBeCloseTo(start.z, 12);
    expect(length3(moved)).toBeCloseTo(1, 12);
    // 90° around Z from +X lands on −Y.
    const east = orbitOffsetZUp(1, 0, 0, Math.PI / 2, 0);
    expect(east.x).toBeCloseTo(0, 12);
    expect(east.y).toBeCloseTo(-1, 12);
    expect(east.z).toBeCloseTo(0, 12);
  });

  it("orbit off Top/Bottom restores world-Z up and leaves the pole", () => {
    for (const id of ["top", "bottom"] as const) {
      const start = viewDirection(id);
      const snappedUp = viewUp(id);
      const after = applyZUpOrbit(start, snappedUp, 0, 0.2);
      expect(after.up).toEqual(DEFAULT_VIEW_UP);
      expect(length3(after.offset)).toBeCloseTo(1, 12);
      expect(Math.hypot(after.offset.x, after.offset.y)).toBeGreaterThan(0.05);
      expect(
        Math.abs(dot3(after.offset, after.up) / length3(after.offset)),
      ).toBeLessThan(0.995);
    }
    // Top + downward drag: azimuth from −up (+Y → −Y) so the camera
    // leaves the pole toward −Y, not an arbitrary +X.
    const fromTop = applyZUpOrbit(
      viewDirection("top"),
      viewUp("top"),
      0,
      0.2,
    );
    expect(fromTop.offset.y).toBeLessThan(0);
    expect(Math.abs(fromTop.offset.x)).toBeLessThan(1e-9);
  });
});
