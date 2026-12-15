import type { ExtrudeDirection } from "./types";

/**
 * Face offset and prism depth along +normal, measured from the sketch plane.
 *
 * Flip reflects the occupied interval about `planeOffsetMm` so midplane is
 * unchanged and two-direction swaps the two sides. Always extrude +normal
 * from `z0` by `depth` — do not also negate the kernel vector.
 */
export function prismAlongNormal(opts: {
  planeOffsetMm: number;
  depthMm: number;
  depth2Mm?: number;
  direction?: ExtrudeDirection;
  flip?: boolean;
}): { z0: number; depth: number } {
  const plane = opts.planeOffsetMm;
  const depth = Math.max(0.01, opts.depthMm);
  const dir = opts.direction ?? "positive";
  let z0: number;
  let span: number;
  if (dir === "midplane") {
    z0 = plane - depth / 2;
    span = depth;
  } else if (dir === "twoDir") {
    const d2 = Math.max(0.01, opts.depth2Mm ?? depth);
    z0 = plane - d2;
    span = depth + d2;
  } else {
    z0 = plane;
    span = depth;
  }
  if (opts.flip) {
    z0 = 2 * plane - z0 - span;
  }
  return { z0, depth: span };
}
