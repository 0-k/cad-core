/**
 * Kernel-agnostic OCCT geometry helpers (sync OcctKernel or async worker.kernel).
 * Kept free of occt-wasm value imports so the app can still lazy-load WASM.
 */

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
};

/**
 * Hollow a solid.
 * Open faces: OCCT `shell` (offset remaining walls, remove listed faces).
 * Closed (no openings): offset inward + cut, so the result is the hollow
 * wall solid — not the inner core that `shell([], thickness)` returns.
 */
export async function shellSolid<H>(
  kernel: ShellKernel<H>,
  shape: H,
  thicknessMm: number,
  faceIndices?: number[],
): Promise<H> {
  const faces = await kernel.getSubShapes(shape, "face");
  const remove =
    faceIndices && faceIndices.length > 0
      ? faceIndices
          .filter((i) => i >= 0 && i < faces.length)
          .map((i) => faces[i]!)
      : [];
  if (remove.length === 0) {
    const inner = await kernel.offset(
      shape,
      -Math.abs(thicknessMm),
      SHELL_TOL_MM,
      JOIN_INTERSECTION,
    );
    const hollow = await kernel.cut(shape, inner);
    return unwrapSingleSolid(kernel, hollow);
  }
  return kernel.shell(shape, remove, thicknessMm, SHELL_TOL_MM);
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
