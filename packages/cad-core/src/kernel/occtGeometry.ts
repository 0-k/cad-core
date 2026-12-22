/**
 * Kernel-agnostic OCCT geometry helpers (sync OcctKernel or async worker.kernel).
 * Kept free of occt-wasm value imports so the app can still lazy-load WASM.
 */

import { shellOffsetMm } from "../domain/features";

export { shellOffsetMm };

/** OCCT thick-solid / offset precision (legacy value used across M4 ops). */
export const SHELL_TOL_MM = 1e-3;

/**
 * `JoinType.Intersection` in occt-wasm (sharp corners).
 * Numeric so this module does not eagerly load the WASM bundle.
 */
export const JOIN_INTERSECTION = 2;

export function volumeCm3(volumeMm3: number): number {
  return volumeMm3 / 1000;
}

export function uniqueSolidName(
  raw: string,
  index: number,
  used: Set<string>,
): string {
  const base =
    raw.replace(/[^\w.+-]+/g, "_").replace(/^_+|_+$/g, "") ||
    `Body_${index + 1}`;
  let name = base;
  let n = 2;
  while (used.has(name)) {
    name = `${base}_${n++}`;
  }
  used.add(name);
  return name;
}

export type ShellKernel<H> = {
  getSubShapes(shape: H, type: "face" | "solid"): H[] | Promise<H[]>;
  shell(
    solid: H,
    faces: H[],
    thickness: number,
    tolerance: number,
  ): H | Promise<H>;
  offset(
    solid: H,
    distance: number,
    tolerance: number,
    joinType?: number,
  ): H | Promise<H>;
  cut(a: H, b: H): H | Promise<H>;
  isCompound?(shape: H): boolean | Promise<boolean>;
  subShapeHashes?(
    shape: H,
    type: "face",
    bound: number,
  ): number[] | Promise<number[]>;
};

export const FACE_HASH_BOUND = 0x7fffffff;

export type ShellSolidOpts = {
  faceIndices?: number[];
  openFaceKeys?: string[];
  direction?: "inward" | "outward";
};

function parseShellOpts(
  faceIndicesOrOpts?: number[] | ShellSolidOpts,
): ShellSolidOpts {
  if (!faceIndicesOrOpts) return {};
  if (Array.isArray(faceIndicesOrOpts)) {
    return { faceIndices: faceIndicesOrOpts };
  }
  return faceIndicesOrOpts;
}

async function resolveOpenFaces<H>(
  kernel: ShellKernel<H>,
  shape: H,
  opts: ShellSolidOpts,
): Promise<H[]> {
  const faces = await kernel.getSubShapes(shape, "face");
  const remove: H[] = [];
  const seen = new Set<number>();
  if (opts.openFaceKeys && opts.openFaceKeys.length > 0) {
    let hashes: number[] = [];
    if (kernel.subShapeHashes) {
      try {
        hashes = await kernel.subShapeHashes(shape, "face", FACE_HASH_BOUND);
      } catch {
        hashes = [];
      }
    }
    for (const key of opts.openFaceKeys) {
      const want = Number(key) >>> 0;
      const idx = hashes.findIndex((h) => (h >>> 0) === want);
      if (idx >= 0 && idx < faces.length && !seen.has(idx)) {
        seen.add(idx);
        remove.push(faces[idx]!);
      }
    }
  }
  if (opts.faceIndices && opts.faceIndices.length > 0) {
    for (const i of opts.faceIndices) {
      if (i >= 0 && i < faces.length && !seen.has(i)) {
        seen.add(i);
        remove.push(faces[i]!);
      }
    }
  }
  return remove;
}

/**
 * Hollow a solid (OCCT `BRepOffsetAPI_MakeThickSolid` / `MakeThickSolidByJoin`).
 *
 * Open faces: `kernel.shell` with signed offset (negative inward, positive outward).
 * Closed (no openings): offset + cut so the result is the wall solid — not the
 * inner core that `shell([], thickness)` returns.
 */
export async function shellSolid<H>(
  kernel: ShellKernel<H>,
  shape: H,
  thicknessMm: number,
  faceIndicesOrOpts?: number[] | ShellSolidOpts,
): Promise<H> {
  const opts = parseShellOpts(faceIndicesOrOpts);
  const direction = opts.direction === "outward" ? "outward" : "inward";
  const mag = Math.abs(thicknessMm);
  const remove = await resolveOpenFaces(kernel, shape, opts);
  if (remove.length === 0) {
    if (direction === "outward") {
      const outer = await kernel.offset(
        shape,
        mag,
        SHELL_TOL_MM,
        JOIN_INTERSECTION,
      );
      const hollow = await kernel.cut(outer, shape);
      return unwrapSingleSolid(kernel, hollow);
    }
    const inner = await kernel.offset(
      shape,
      -mag,
      SHELL_TOL_MM,
      JOIN_INTERSECTION,
    );
    const hollow = await kernel.cut(shape, inner);
    return unwrapSingleSolid(kernel, hollow);
  }
  // occt-wasm `shell` (MakeThickSolidByJoin): positive thickness hollows
  // inward (bbox unchanged); negative grows outward. Opposite of `offset()`.
  return kernel.shell(shape, remove, -shellOffsetMm(mag, direction), SHELL_TOL_MM);
}

async function unwrapSingleSolid<H>(
  kernel: ShellKernel<H>,
  shape: H,
): Promise<H> {
  if (!kernel.isCompound) return shape;
  if (!(await kernel.isCompound(shape))) return shape;
  const solids = await kernel.getSubShapes(shape, "solid");
  return solids.length === 1 ? solids[0]! : shape;
}

export type NamedShape<H = unknown> = {
  name: string;
  shape: H;
};

export type XcafDocument = {
  addShape(shape: unknown, options?: { name?: string }): unknown;
  exportSTEP(): string;
  exportGLTF(): Uint8Array;
  close(): void;
};

export type XcafKernel = {
  createXCAFDocument(): XcafDocument;
};

function addNamedShapes(
  doc: XcafDocument,
  solids: NamedShape[],
): void {
  const used = new Set<string>();
  solids.forEach((s, i) => {
    doc.addShape(s.shape, { name: uniqueSolidName(s.name, i, used) });
  });
}

/** STEP: compound of named parts (XCAF). */
export function exportNamedSolidsStep(
  kernel: XcafKernel,
  solids: NamedShape[],
): string {
  if (solids.length === 0) throw new Error("No solids to export");
  const doc = kernel.createXCAFDocument();
  try {
    addNamedShapes(doc, solids);
    return doc.exportSTEP();
  } finally {
    doc.close();
  }
}

/** Binary glTF (.glb) of all named bodies via XCAF meshing. */
export function exportNamedSolidsGlb(
  kernel: XcafKernel,
  solids: NamedShape[],
): Uint8Array {
  if (solids.length === 0) throw new Error("No solids to export");
  const doc = kernel.createXCAFDocument();
  try {
    addNamedShapes(doc, solids);
    return doc.exportGLTF();
  } finally {
    doc.close();
  }
}

export type StepSolidCounter<H> = {
  importStep(data: string): H;
  isSolid(shape: H): boolean;
  subShapeCount(shape: H, type: "solid"): number;
};

/** Count top-level solid bodies in a STEP string (via re-import). */
export function countSolidsInStep<H>(
  kernel: StepSolidCounter<H>,
  step: string,
): number {
  const shape = kernel.importStep(step);
  if (kernel.isSolid(shape)) return 1;
  return kernel.subShapeCount(shape, "solid");
}
