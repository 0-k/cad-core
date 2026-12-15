/**
 * Hidden-line polylines via occt-wasm `projectEdges` + `wireframe`.
 * Reimplements the package's unexported `collectEdges` (views.js).
 */
import type { ProjectionData, ShapeHandle } from "occt-wasm";

export type Vec3 = { x: number; y: number; z: number };

/** Flattened 2D polyline in view space: [x, y, x, y, ...], y up. */
export type HlrPolyline = number[];

export type HlrResult = {
  visible: HlrPolyline[];
  hidden: HlrPolyline[];
};

export type HlrKernel = {
  projectEdges(
    shape: ShapeHandle,
    viewOrigin: Vec3,
    viewDirection: Vec3,
    xAxis?: Vec3,
  ): ProjectionData | Promise<ProjectionData>;
  wireframe(
    shape: ShapeHandle,
    deflection?: number,
  ):
    | { points: Float32Array; edgeGroups: Int32Array }
    | Promise<{ points: Float32Array; edgeGroups: Int32Array }>;
  release(shape: ShapeHandle): void | Promise<void>;
  getBoundingBox?(shape: ShapeHandle):
    | {
        xmin: number;
        ymin: number;
        zmin: number;
        xmax: number;
        ymax: number;
        zmax: number;
      }
    | Promise<{
        xmin: number;
        ymin: number;
        zmin: number;
        xmax: number;
        ymax: number;
        zmax: number;
      }>;
};

const ORIGIN: Vec3 = { x: 0, y: 0, z: 0 };

const PROJECTION_FIELDS = [
  "visibleOutline",
  "visibleSmooth",
  "visibleSharp",
  "hiddenOutline",
  "hiddenSmooth",
  "hiddenSharp",
] as const;

function toLines(wf: {
  points: Float32Array;
  edgeGroups: Int32Array;
}): HlrPolyline[] {
  const { points, edgeGroups } = wf;
  const lines: HlrPolyline[] = [];
  for (let g = 0; g < edgeGroups.length; g += 3) {
    const start = edgeGroups[g]!;
    const count = edgeGroups[g + 1]!;
    const line: number[] = [];
    for (let i = 0; i < count; i += 3) {
      line.push(points[start + i]!, points[start + i + 1]!);
    }
    if (line.length >= 4) lines.push(line);
  }
  return lines;
}

async function deflectionFor(
  kernel: HlrKernel,
  shape: ShapeHandle,
  deflection?: number,
): Promise<number> {
  if (deflection != null) return deflection;
  if (!kernel.getBoundingBox) return 0.1;
  const bb = await kernel.getBoundingBox(shape);
  const diag = Math.hypot(
    bb.xmax - bb.xmin,
    bb.ymax - bb.ymin,
    bb.zmax - bb.zmin,
  );
  return Math.max(diag * 0.002, 1e-4);
}

/**
 * Orthographic HLR. `viewTowardViewer` is the view-plane normal pointing
 * from the scene toward the camera (camera.position − target). `xAxis` is
 * screen-right. Result polylines lie in that plane (z discarded).
 */
export async function collectProjectedEdges(
  kernel: HlrKernel,
  shape: ShapeHandle,
  viewTowardViewer: Vec3,
  xAxis: Vec3,
  deflection?: number,
): Promise<HlrResult> {
  const defl = await deflectionFor(kernel, shape, deflection);
  const proj = await kernel.projectEdges(
    shape,
    ORIGIN,
    viewTowardViewer,
    xAxis,
  );
  try {
    const take = async (h: ShapeHandle) => {
      if (Number(h) === 0) return [];
      return toLines(await kernel.wireframe(h, defl));
    };
    return {
      visible: [
        ...(await take(proj.visibleOutline)),
        ...(await take(proj.visibleSmooth)),
        ...(await take(proj.visibleSharp)),
      ],
      hidden: [
        ...(await take(proj.hiddenOutline)),
        ...(await take(proj.hiddenSmooth)),
        ...(await take(proj.hiddenSharp)),
      ],
    };
  } finally {
    for (const field of PROJECTION_FIELDS) {
      const h = proj[field];
      if (Number(h) !== 0) await kernel.release(h);
    }
  }
}
