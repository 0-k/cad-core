/**
 * Region extrude / array / join-cut on a sync or async OCCT kernel.
 * Kept free of occt-wasm value imports so tests can pass OcctKernel.init()
 * and the app can pass the main-thread kernel (addHolesInFace is not on the worker proxy).
 */
import {
  planeBasis,
  planeNormal,
  sketchDirToWorld,
  sketchToWorld,
  type SketchPlaneId,
  type Vec3,
} from "../domain/sketchPlanes";
import type { SketchLoop } from "../domain/regions";
import {
  normalizeLinearArray,
  sketchArrayLimitError,
  sketchArrayPlacements,
} from "../domain/sketchArray";
import { prismAlongNormal } from "../domain/extrudeSpan";
import type { ExtrudeDirection, SketchArray } from "../domain/types";

export type RegionKernelHandle = unknown;

export type RegionKernel<H = RegionKernelHandle> = {
  makeCircleEdge(center: Vec3, normal: Vec3, radius: number): H | Promise<H>;
  makeLineEdge(start: Vec3, end: Vec3): H | Promise<H>;
  makeWire(edges: H[]): H | Promise<H>;
  makeFace(wire: H): H | Promise<H>;
  addHolesInFace(face: H, holeWires: H[]): H | Promise<H>;
  extrude(shape: H, dx: number, dy: number, dz: number): H | Promise<H>;
  translate(shape: H, dx: number, dy: number, dz: number): H | Promise<H>;
  rotate(
    shape: H,
    axis: { point: Vec3; direction: Vec3 },
    angleRad: number,
  ): H | Promise<H>;
  fuse(a: H, b: H): H | Promise<H>;
  cut(a: H, b: H): H | Promise<H>;
  fuseAll(shapes: H[]): H | Promise<H>;
  makeCompound(shapes: H[]): H | Promise<H>;
  /** 3×4 row-major rigid placement. Optional on older test fakes. */
  transform?(shape: H, matrix: number[]): H | Promise<H>;
  getVolume(shape: H): number | Promise<number>;
  getBoundingBox(shape: H):
    | { xmin: number; xmax: number; ymin: number; ymax: number; zmin: number; zmax: number }
    | Promise<{
        xmin: number;
        xmax: number;
        ymin: number;
        ymax: number;
        zmin: number;
        zmax: number;
      }>;
  getSubShapes(shape: H, type: "face"): H[] | Promise<H[]>;
  surfaceType(face: H): string | Promise<string>;
};

export type OcctSketchRegion = {
  outer: SketchLoop;
  holes: SketchLoop[];
};

export type ExtrudeRegionsOpts<H> = {
  regions: OcctSketchRegion[];
  plane: SketchPlaneId;
  /**
   * Sketch plane + user offset along the plane normal (mm). Not the
   * midplane-shifted face — `prismAlongNormal` places the face.
   */
  offsetMm: number;
  depthMm: number;
  depth2Mm?: number;
  direction?: ExtrudeDirection;
  flip?: boolean;
  array?: SketchArray;
  op?: "new" | "join" | "cut";
  target?: H;
  throughAll?: boolean;
  /**
   * Rigid 3×4 row-major matrix applied to the tool after patterning and
   * before join/cut. Undefined = identity (standard-plane path unchanged).
   */
  placementMatrix?: number[];
};

export type ExtrudeRegionsResult<H> = {
  shape: H;
  booleanOps: number;
  usedCompound: boolean;
};

/** Last join/cut boolean count (0 or 1). Tests assert the cut uses one boolean. */
export let lastRegionBooleanOps = 0;

function shoelace(pts: Array<{ x: number; y: number }>): number {
  let a = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % n]!;
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

async function fuseMany<H>(kernel: RegionKernel<H>, shapes: H[]): Promise<H> {
  if (shapes.length === 0) throw new Error("No solids to fuse");
  if (shapes.length === 1) return shapes[0] as H;
  try {
    return (await kernel.fuseAll(shapes)) as H;
  } catch {
    let acc = shapes[0] as H;
    for (let i = 1; i < shapes.length; i++) {
      acc = (await kernel.fuse(acc, shapes[i] as H)) as H;
    }
    return acc;
  }
}

async function wireFromLoop<H>(
  kernel: RegionKernel<H>,
  loop: SketchLoop,
  plane: SketchPlaneId,
  offsetMm: number,
  asHole: boolean,
): Promise<H> {
  const n = planeNormal(plane);
  const nn = asHole
    ? { x: -n.x, y: -n.y, z: -n.z }
    : n;
  if (loop.kind === "circle") {
    const c = sketchToWorld(plane, loop.center.x, loop.center.y, offsetMm);
    const edge = await kernel.makeCircleEdge(c, nn, loop.radius);
    return kernel.makeWire([edge]);
  }
  let pts = loop.pts;
  const ccw = shoelace(pts) >= 0;
  const wantCcw = !asHole;
  if (ccw !== wantCcw) pts = [...pts].reverse();
  const edges: H[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    const aw = sketchToWorld(plane, a.x, a.y, offsetMm);
    const bw = sketchToWorld(plane, b.x, b.y, offsetMm);
    edges.push(await kernel.makeLineEdge(aw, bw));
  }
  return kernel.makeWire(edges);
}

async function faceFromRegion<H>(
  kernel: RegionKernel<H>,
  region: OcctSketchRegion,
  plane: SketchPlaneId,
  offsetMm: number,
  reverseHoles: boolean,
): Promise<H> {
  const outer = await wireFromLoop(
    kernel,
    region.outer,
    plane,
    offsetMm,
    false,
  );
  let face = await kernel.makeFace(outer);
  if (region.holes.length === 0) return face;
  const holeWires: H[] = [];
  for (const hole of region.holes) {
    holeWires.push(
      await wireFromLoop(kernel, hole, plane, offsetMm, !reverseHoles),
    );
  }
  return kernel.addHolesInFace(face, holeWires);
}

function bboxDiagonal(bb: {
  xmin: number;
  xmax: number;
  ymin: number;
  ymax: number;
  zmin: number;
  zmax: number;
}): number {
  return Math.hypot(bb.xmax - bb.xmin, bb.ymax - bb.ymin, bb.zmax - bb.zmin);
}

function bboxSizeOn(
  bb: {
    xmin: number;
    xmax: number;
    ymin: number;
    ymax: number;
    zmin: number;
    zmax: number;
  },
  axis: Vec3,
): number {
  return (
    Math.abs(axis.x) * (bb.xmax - bb.xmin) +
    Math.abs(axis.y) * (bb.ymax - bb.ymin) +
    Math.abs(axis.z) * (bb.zmax - bb.zmin)
  );
}

async function extrudeFace<H>(
  kernel: RegionKernel<H>,
  face: H,
  plane: SketchPlaneId,
  depthMm: number,
): Promise<H> {
  const n = planeNormal(plane);
  return kernel.extrude(face, n.x * depthMm, n.y * depthMm, n.z * depthMm);
}

async function solidFromRegion<H>(
  kernel: RegionKernel<H>,
  region: OcctSketchRegion,
  plane: SketchPlaneId,
  offsetMm: number,
  depthMm: number,
): Promise<H> {
  const tryHoles = async (reverseHoles: boolean): Promise<H> => {
    const face = await faceFromRegion(
      kernel,
      region,
      plane,
      offsetMm,
      reverseHoles,
    );
    return extrudeFace(kernel, face, plane, depthMm);
  };

  if (region.holes.length === 0) {
    return tryHoles(false);
  }

  const outerFace = await faceFromRegion(
    kernel,
    { outer: region.outer, holes: [] },
    plane,
    offsetMm,
    false,
  );
  const unholed = await extrudeFace(kernel, outerFace, plane, depthMm);
  const volUnholed = await kernel.getVolume(unholed);

  const attempt = async (reverse: boolean): Promise<H | null> => {
    try {
      const solid = await tryHoles(reverse);
      const vol = await kernel.getVolume(solid);
      // A single small hole can be << 0.1% of the plate; any real drop is enough.
      if (vol > 0 && vol < volUnholed - 1e-6) return solid;
      return null;
    } catch {
      return null;
    }
  };

  const first = await attempt(false);
  if (first) return first;
  const second = await attempt(true);
  if (second) return second;
  throw new Error("Failed to add holes to region face");
}

async function patternTool<H>(
  kernel: RegionKernel<H>,
  tool: H,
  array: SketchArray | undefined,
  plane: SketchPlaneId,
  offsetMm: number,
): Promise<{ shape: H; usedCompound: boolean }> {
  if (!array) return { shape: tool, usedCompound: false };
  const limit = sketchArrayLimitError(array);
  if (limit) throw new Error(limit);
  const placements = sketchArrayPlacements(array);
  if (placements.length <= 1) return { shape: tool, usedCompound: false };

  const n = planeNormal(plane);
  const instances: H[] = [];
  for (const p of placements) {
    let s = tool;
    if (p.angleRad !== 0 && array.kind === "circular") {
      const c = sketchToWorld(plane, array.centerU, array.centerV, offsetMm);
      s = await kernel.rotate(s, { point: c, direction: n }, p.angleRad);
    }
    if (p.du !== 0 || p.dv !== 0) {
      const w = sketchDirToWorld(plane, p.du, p.dv);
      s = await kernel.translate(s, w.x, w.y, w.z);
    }
    instances.push(s);
  }

  let useCompound = false;
  if (array.kind === "linear") {
    const a = normalizeLinearArray(array);
    const bb = await kernel.getBoundingBox(tool);
    const basis = planeBasis(plane);
    const sizeU = bboxSizeOn(bb, basis.u);
    const sizeV = bboxSizeOn(bb, basis.v);
    useCompound =
      Math.abs(a.spacingU) + 1e-6 >= sizeU &&
      (a.countV <= 1 || Math.abs(a.spacingV) + 1e-6 >= sizeV);
  }
  if (useCompound) {
    try {
      return { shape: await kernel.makeCompound(instances), usedCompound: true };
    } catch {
      useCompound = false;
    }
  }
  return { shape: await fuseMany(kernel, instances), usedCompound: false };
}

/**
 * One planar face per region (exact circle edges for circle loops),
 * extrude, fuse regions, optional sketch-plane array, then one join/cut.
 */
export async function extrudeRegionsOnKernel<H>(
  kernel: RegionKernel<H>,
  opts: ExtrudeRegionsOpts<H>,
): Promise<ExtrudeRegionsResult<H>> {
  lastRegionBooleanOps = 0;
  if (opts.regions.length === 0) {
    throw new Error("Sketch has no closed region");
  }
  const op = opts.op ?? "new";
  if ((op === "join" || op === "cut") && opts.target == null) {
    throw new Error(
      op === "cut"
        ? "Cut needs a target body earlier in the feature tree"
        : "Join needs a target body earlier in the feature tree",
    );
  }

  let depthMm = Math.max(0.01, opts.depthMm);
  let depth2Mm = opts.depth2Mm;
  let direction = opts.direction ?? "positive";
  if (opts.throughAll && op === "cut" && opts.target != null) {
    const bb = await kernel.getBoundingBox(opts.target);
    depthMm = Math.max(depthMm, bboxDiagonal(bb));
    // Through-all is one-sided from the sketch plane (then flip).
    direction = "positive";
    depth2Mm = undefined;
  }
  const { z0, depth } = prismAlongNormal({
    planeOffsetMm: opts.offsetMm,
    depthMm,
    depth2Mm,
    direction,
    flip: opts.flip,
  });

  const solids: H[] = [];
  for (const region of opts.regions) {
    solids.push(
      await solidFromRegion(kernel, region, opts.plane, z0, depth),
    );
  }
  const fusedRegions = await fuseMany(kernel, solids);
  const patterned = await patternTool(
    kernel,
    fusedRegions,
    opts.array,
    opts.plane,
    opts.offsetMm,
  );

  let tool = patterned.shape;
  const m = opts.placementMatrix;
  if (m && m.length === 12) {
    if (!kernel.transform) {
      throw new Error("Kernel cannot place a custom sketch plane");
    }
    tool = (await kernel.transform(tool, m)) as H;
  }

  if (op === "new" || opts.target == null) {
    return {
      shape: tool,
      booleanOps: 0,
      usedCompound: patterned.usedCompound,
    };
  }

  const result =
    op === "cut"
      ? await kernel.cut(opts.target, tool)
      : await kernel.fuse(opts.target, tool);
  lastRegionBooleanOps = 1;
  return {
    shape: result,
    booleanOps: 1,
    usedCompound: patterned.usedCompound,
  };
}
