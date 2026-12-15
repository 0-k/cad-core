import polygonClipping from "polygon-clipping";
import type { Vec2 } from "../domain/types";
import { flatToProfile, profileToFlat } from "../domain/profiles";

export type BooleanOp = "union" | "difference" | "intersect" | "xor";

export type BooleanRingsResult = { rings: number[][] };

type PcRing = [number, number][];
type PcPolygon = PcRing[];
type PcMulti = PcPolygon[];

function toPcRing(flat: number[]): PcRing {
  const ring: PcRing = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    ring.push([flat[i]!, flat[i + 1]!]);
  }
  if (ring.length >= 2) {
    const a = ring[0]!;
    const b = ring[ring.length - 1]!;
    if (a[0] !== b[0] || a[1] !== b[1]) ring.push([a[0], a[1]]);
  }
  return ring;
}

function fromPcMulti(multi: PcMulti): number[][] {
  const rings: number[][] = [];
  for (const poly of multi) {
    for (const ring of poly) {
      const pts: Vec2[] = [];
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i]!;
        if (
          i === ring.length - 1 &&
          pts.length > 0 &&
          pts[0]!.x === p[0] &&
          pts[0]!.y === p[1]
        ) {
          continue;
        }
        pts.push({ x: p[0], y: p[1] });
      }
      if (pts.length >= 3) rings.push(profileToFlat(pts));
    }
  }
  return rings;
}

/** Pure-TS boolean via polygon-clipping (WASM fallback). */
export function booleanPolygonsTs(
  op: BooleanOp,
  subject: number[],
  clip: number[],
): BooleanRingsResult {
  const a: PcPolygon = [toPcRing(subject)];
  const b: PcPolygon = [toPcRing(clip)];
  let multi: PcMulti;
  switch (op) {
    case "difference":
      multi = polygonClipping.difference(a, b);
      break;
    case "intersect":
      multi = polygonClipping.intersection(a, b);
      break;
    case "xor":
      multi = polygonClipping.xor(a, b);
      break;
    default:
      multi = polygonClipping.union(a, b);
  }
  return { rings: fromPcMulti(multi) };
}

export function flattenRingsToProfiles(rings: number[][]): Vec2[][] {
  return rings.map(flatToProfile).filter((r) => r.length >= 3);
}
