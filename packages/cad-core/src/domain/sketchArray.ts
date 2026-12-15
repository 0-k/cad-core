import type { ExtrudeFeature, SketchArray } from "./types";

/** Soft cap so a mistyped 200×200 grid cannot freeze rebuild. */
export const SKETCH_ARRAY_MAX_INSTANCES = 2000;

export type SketchArrayPlacement = {
  /** Translation in sketch-plane U (mm) from the seed instance. */
  du: number;
  /** Translation in sketch-plane V (mm) from the seed instance. */
  dv: number;
  /**
   * Rotation about the sketch-plane normal (radians).
   * Circular arrays rotate around (`centerU`, `centerV`); linear is 0.
   */
  angleRad: number;
};

export type LinearSketchArray = Extract<SketchArray, { kind: "linear" }>;

/** Fill missing Y count/spacing so old 1D `{ countU, spacingU }` still builds. */
export function normalizeLinearArray(
  array: LinearSketchArray,
): LinearSketchArray & { countV: number; spacingV: number } {
  return {
    ...array,
    kind: "linear",
    countU: Math.max(1, Math.round(array.countU) || 1),
    countV: Math.max(1, Math.round(array.countV ?? 1) || 1),
    spacingU: Number.isFinite(array.spacingU) ? array.spacingU : 0,
    spacingV:
      typeof array.spacingV === "number" && Number.isFinite(array.spacingV)
        ? array.spacingV
        : 0,
  };
}

export function sketchArrayCount(array: SketchArray): number {
  if (array.kind === "linear") {
    const a = normalizeLinearArray(array);
    return a.countU * a.countV;
  }
  return Math.max(1, Math.round(array.count) || 1);
}

/** Human-readable error when the instance cap is exceeded; null if ok. */
export function sketchArrayLimitError(array: SketchArray): string | null {
  const n = sketchArrayCount(array);
  if (n > SKETCH_ARRAY_MAX_INSTANCES) {
    return `Array has ${n} instances (max ${SKETCH_ARRAY_MAX_INSTANCES})`;
  }
  return null;
}

/**
 * Instance placements in sketch-plane units.
 * Linear: row-major, U fastest, seed at (0,0).
 * Circular: `count` copies, step = angleDeg/count (360° does not duplicate 0).
 */
export function sketchArrayPlacements(array: SketchArray): SketchArrayPlacement[] {
  if (array.kind === "linear") {
    const a = normalizeLinearArray(array);
    const out: SketchArrayPlacement[] = [];
    for (let j = 0; j < a.countV; j++) {
      for (let i = 0; i < a.countU; i++) {
        out.push({
          du: i * a.spacingU,
          dv: j * a.spacingV,
          angleRad: 0,
        });
      }
    }
    return out;
  }
  const n = Math.max(1, Math.round(array.count) || 1);
  const step = (((array.angleDeg || 360) * Math.PI) / 180) / n;
  const out: SketchArrayPlacement[] = [];
  for (let i = 0; i < n; i++) {
    out.push({ du: 0, dv: 0, angleRad: step * i });
  }
  return out;
}

/** Stable hash fragment for an already-resolved array (spacings in mm). */
export function sketchArrayHashKey(array: SketchArray | undefined): string {
  if (!array) return "";
  if (array.kind === "linear") {
    const a = normalizeLinearArray(array);
    // 1D (Y count 1) keeps the single-direction key. Y is appended only when
    // countV > 1 so existing 1-row arrays rebuild with the same hash.
    if (a.countV <= 1) return `lin:${a.countU}:${a.spacingU}`;
    return `lin:${a.countU}x${a.countV}:${a.spacingU}:${a.spacingV}`;
  }
  return `cir:${Math.max(1, Math.round(array.count) || 1)}:${array.angleDeg}:${array.centerU},${array.centerV}`;
}

export const LINEAR_ARRAY_DEFAULT: LinearSketchArray = {
  kind: "linear",
  countU: 2,
  countV: 2,
  spacingU: 20,
  spacingV: 20,
};

export const CIRCULAR_ARRAY_DEFAULT: Extract<SketchArray, { kind: "circular" }> =
  {
    kind: "circular",
    count: 8,
    angleDeg: 360,
    centerU: 0,
    centerV: 0,
  };

export type ExtrudeArrayKind = "off" | "linear" | "circular";

/**
 * Stamped on the array while it is on so Off can restore a legacy rings
 * extrude. `""` means profileMode was unset. Omitted when the feature was
 * already regions. Not hashed.
 */
type ArrayWithRestore = SketchArray & {
  restoreProfileMode?: ExtrudeFeature["profileMode"] | "";
};

function needsRegionsPath(f: ExtrudeFeature): boolean {
  return (
    f.op === "join" ||
    f.op === "cut" ||
    !!f.targetFeatureId ||
    !!f.flip ||
    !!f.throughAll
  );
}

function stampArrayRestore(
  array: SketchArray,
  feature: ExtrudeFeature,
): SketchArray {
  const existing = (feature.array as ArrayWithRestore | undefined)
    ?.restoreProfileMode;
  if (existing !== undefined) {
    return { ...array, restoreProfileMode: existing } as ArrayWithRestore;
  }
  if (feature.profileMode === "regions") return array;
  return {
    ...array,
    restoreProfileMode: feature.profileMode ?? "",
  } as ArrayWithRestore;
}

function restoreProfileModeAfterArrayOff(
  feature: ExtrudeFeature,
): ExtrudeFeature {
  const restore = (feature.array as ArrayWithRestore | undefined)
    ?.restoreProfileMode;
  const next: ExtrudeFeature = { ...feature, array: undefined };
  if (needsRegionsPath(next)) {
    return { ...next, profileMode: "regions" };
  }
  if (restore === "") {
    const { profileMode: _drop, ...legacy } = next;
    return legacy;
  }
  if (restore === "rings" || restore === "regions") {
    return { ...next, profileMode: restore };
  }
  return next;
}

/**
 * Linear X/Y fields live on every extrude (not only regions mode). Turning
 * array on switches `profileMode` to regions so the kernel actually grids
 * the tool; rings ignore array. Turning array Off restores the prior
 * profileMode when no join/cut/flip/through-all still needs regions.
 */
export function applyExtrudeArrayKind(
  feature: ExtrudeFeature,
  kind: ExtrudeArrayKind,
): ExtrudeFeature {
  if (kind === "off") return restoreProfileModeAfterArrayOff(feature);
  if (kind === "linear") {
    return {
      ...feature,
      profileMode: "regions",
      array: stampArrayRestore(
        feature.array?.kind === "linear"
          ? feature.array
          : { ...LINEAR_ARRAY_DEFAULT },
        feature,
      ),
    };
  }
  return {
    ...feature,
    profileMode: "regions",
    array: stampArrayRestore(
      feature.array?.kind === "circular"
        ? feature.array
        : { ...CIRCULAR_ARRAY_DEFAULT },
      feature,
    ),
  };
}
