/**
 * Document-side NURBS CV net helpers (L3.3).
 * Exact surfaces rebuild via OcctKernel.nurbsSurface (main thread) → BREP → worker.
 */

export type NurbsPole = { x: number; y: number; z: number };

export type NurbsNet = {
  degreeU: number;
  degreeV: number;
  /** poles[i][j] = i-th along U, j-th along V (OCCT NurbsSurfaceInput). */
  poles: NurbsPole[][];
  knotsU: number[];
  knotsV: number[];
  multiplicitiesU: number[];
  multiplicitiesV: number[];
};

/** Clamped open knot vector for `n` poles at `degree` (OCCT mult form). */
export function clampedKnots(
  poleCount: number,
  degree: number,
): { knots: number[]; multiplicities: number[] } {
  const n = Math.max(degree + 1, poleCount | 0);
  const d = Math.max(1, Math.min(degree | 0, n - 1));
  const sum = n + d + 1;
  const interior = sum - 2 * (d + 1);
  if (interior <= 0) {
    return { knots: [0, 1], multiplicities: [d + 1, d + 1] };
  }
  const knots = [0];
  const multiplicities = [d + 1];
  for (let i = 1; i <= interior; i++) {
    knots.push(i / (interior + 1));
    multiplicities.push(1);
  }
  knots.push(1);
  multiplicities.push(d + 1);
  return { knots, multiplicities };
}

/** Default 3×3 CV net on XY with a center bump (mm). */
export function defaultNurbsNet(sizeMm = 40, bumpMm = 12): NurbsNet {
  const nU = 3;
  const nV = 3;
  const degreeU = 2;
  const degreeV = 2;
  const poles: NurbsPole[][] = [];
  for (let i = 0; i < nU; i++) {
    const row: NurbsPole[] = [];
    for (let j = 0; j < nV; j++) {
      const u = i / (nU - 1);
      const v = j / (nV - 1);
      const bump = i === 1 && j === 1 ? bumpMm : 0;
      row.push({
        x: u * sizeMm,
        y: v * sizeMm,
        z: bump,
      });
    }
    poles.push(row);
  }
  const ku = clampedKnots(nU, degreeU);
  const kv = clampedKnots(nV, degreeV);
  return {
    degreeU,
    degreeV,
    poles,
    knotsU: ku.knots,
    knotsV: kv.knots,
    multiplicitiesU: ku.multiplicities,
    multiplicitiesV: kv.multiplicities,
  };
}

export function resizeNurbsNet(
  net: NurbsNet,
  nU: number,
  nV: number,
  degreeU?: number,
  degreeV?: number,
): NurbsNet {
  const uCount = Math.max(2, nU | 0);
  const vCount = Math.max(2, nV | 0);
  const dU = Math.max(1, Math.min(degreeU ?? net.degreeU, uCount - 1));
  const dV = Math.max(1, Math.min(degreeV ?? net.degreeV, vCount - 1));
  const poles: NurbsPole[][] = [];
  for (let i = 0; i < uCount; i++) {
    const row: NurbsPole[] = [];
    for (let j = 0; j < vCount; j++) {
      const srcRow = net.poles[Math.min(i, net.poles.length - 1)]!;
      const src =
        srcRow[Math.min(j, srcRow.length - 1)] ??
        ({ x: i * 10, y: j * 10, z: 0 } as NurbsPole);
      row.push({ ...src });
    }
    poles.push(row);
  }
  const ku = clampedKnots(uCount, dU);
  const kv = clampedKnots(vCount, dV);
  return {
    degreeU: dU,
    degreeV: dV,
    poles,
    knotsU: ku.knots,
    knotsV: kv.knots,
    multiplicitiesU: ku.multiplicities,
    multiplicitiesV: kv.multiplicities,
  };
}

export function setNurbsPole(
  net: NurbsNet,
  i: number,
  j: number,
  pole: NurbsPole,
): NurbsNet {
  const poles = net.poles.map((row, ri) =>
    row.map((p, cj) => (ri === i && cj === j ? { ...pole } : { ...p })),
  );
  return { ...net, poles };
}

export function nurbsNetHash(net: NurbsNet): string {
  const flat = net.poles
    .flatMap((row) => row.map((p) => `${p.x},${p.y},${p.z}`))
    .join(";");
  return `${net.degreeU}x${net.degreeV}:${net.poles.length}x${net.poles[0]?.length ?? 0}:${flat}:${net.knotsU.join(",")}:${net.knotsV.join(",")}`;
}
