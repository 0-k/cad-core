import { describe, expect, it } from "vitest";
import {
  createPlanePickSession,
  edgeEndpoints,
  nearestPointWithinPx,
  reservePlanePickSlot,
  resolvePlanePickSnap,
  resolvedPlanePickPoints,
  setPlanePickSlot,
  uniquePoints,
} from "./planePick";

describe("plane pick snap math", () => {
  it("snaps to the nearest candidate within 12 px", () => {
    const hit = nearestPointWithinPx(100, 100, [
      { point: { x: 1, y: 0, z: 0 }, sx: 108, sy: 104 },
      { point: { x: 9, y: 0, z: 0 }, sx: 140, sy: 100 },
    ]);
    expect(hit).toEqual({ x: 1, y: 0, z: 0 });
  });

  it("returns null when every candidate is farther than maxPx", () => {
    expect(
      nearestPointWithinPx(0, 0, [
        { point: { x: 1, y: 0, z: 0 }, sx: 20, sy: 0 },
      ]),
    ).toBeNull();
  });

  it("reads edge endpoints from a polyline", () => {
    const pts = new Float32Array([0, 0, 0, 1, 0, 0, 2, 0, 0]);
    expect(edgeEndpoints(pts)).toEqual([
      { x: 0, y: 0, z: 0 },
      { x: 2, y: 0, z: 0 },
    ]);
  });

  it("dedupes coincident vertices", () => {
    expect(
      uniquePoints([
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 0, z: 0 },
        { x: 1, y: 0, z: 0 },
      ]),
    ).toHaveLength(2);
  });
});

describe("plane pick accumulation", () => {
  it("keeps earlier points when a later snap resolves first", () => {
    const session = createPlanePickSession();
    const a = reservePlanePickSlot(session);
    const b = reservePlanePickSlot(session);
    expect(a).toBe(0);
    expect(b).toBe(1);
    const p1 = { x: 1, y: 0, z: 0 };
    const p2 = { x: 2, y: 0, z: 0 };
    const later = resolvePlanePickSnap(session, b!, p2);
    expect(later.points).toEqual([p2]);
    expect(later.complete).toBe(false);
    const earlier = resolvePlanePickSnap(session, a!, p1);
    expect(earlier.points).toEqual([p1, p2]);
    expect(earlier.complete).toBe(false);
    const c = reservePlanePickSlot(session);
    expect(resolvePlanePickSnap(session, c!, { x: 3, y: 0, z: 0 }).complete).toBe(
      true,
    );
  });

  it("does not complete while a snap is still in flight", () => {
    const session = createPlanePickSession();
    const a = reservePlanePickSlot(session)!;
    const b = reservePlanePickSlot(session)!;
    const c = reservePlanePickSlot(session)!;
    setPlanePickSlot(session, a, { x: 1, y: 0, z: 0 });
    setPlanePickSlot(session, b, { x: 2, y: 0, z: 0 });
    setPlanePickSlot(session, c, { x: 3, y: 0, z: 0 });
    expect(resolvedPlanePickPoints(session)).toHaveLength(3);
    expect(resolvePlanePickSnap(session, a, { x: 1, y: 0, z: 0 }).complete).toBe(
      false,
    );
    expect(resolvePlanePickSnap(session, b, { x: 2, y: 0, z: 0 }).complete).toBe(
      false,
    );
    expect(resolvePlanePickSnap(session, c, { x: 3, y: 0, z: 0 }).complete).toBe(
      true,
    );
  });

  it("drops a missed click without losing a later reserved point", () => {
    const session = createPlanePickSession();
    const a = reservePlanePickSlot(session)!;
    const b = reservePlanePickSlot(session)!;
    resolvePlanePickSnap(session, a, null);
    const kept = resolvePlanePickSnap(session, b, { x: 4, y: 0, z: 0 });
    expect(kept.points).toEqual([{ x: 4, y: 0, z: 0 }]);
    expect(kept.complete).toBe(false);
  });
});
