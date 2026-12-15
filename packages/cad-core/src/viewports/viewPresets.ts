/**
 * Named 3D camera directions for illustration views (Z-up).
 * Direction is the unit vector from look-at target to camera.
 */

export type ViewPresetId =
  | "iso"
  | "front"
  | "back"
  | "left"
  | "right"
  | "top"
  | "bottom";

export type Vec3 = { x: number; y: number; z: number };

const SQRT3 = Math.sqrt(3);

/** Default 3/4 framing used by the viewport before any Iso button press. */
export const DEFAULT_VIEW_DIR: Vec3 = normalize({ x: 1, y: -1.1, z: 0.85 });

export const DEFAULT_VIEW_UP: Vec3 = { x: 0, y: 0, z: 1 };

/**
 * Four upper isometric corners, cycling CCW around +Z.
 * Index 0 is true isometric from +X −Y +Z: (1, −1, 1) / √3.
 */
export const ISO_CORNERS: readonly Vec3[] = [
  { x: 1 / SQRT3, y: -1 / SQRT3, z: 1 / SQRT3 },
  { x: 1 / SQRT3, y: 1 / SQRT3, z: 1 / SQRT3 },
  { x: -1 / SQRT3, y: 1 / SQRT3, z: 1 / SQRT3 },
  { x: -1 / SQRT3, y: -1 / SQRT3, z: 1 / SQRT3 },
];

export const VIEW_PRESET_IDS: readonly ViewPresetId[] = [
  "iso",
  "front",
  "back",
  "left",
  "right",
  "top",
  "bottom",
];

export const VIEW_PRESET_LABEL: Record<ViewPresetId, string> = {
  iso: "Iso",
  front: "Front",
  back: "Back",
  left: "Left",
  right: "Right",
  top: "Top",
  bottom: "Bottom",
};

export function nextIsoCorner(current: number): number {
  return (clampIsoCorner(current) + 1) % 4;
}

export function clampIsoCorner(index: number): number {
  return ((index % 4) + 4) % 4;
}

/** Unit vector from target to camera for a named view. */
export function viewDirection(id: ViewPresetId, isoCorner = 0): Vec3 {
  switch (id) {
    case "iso":
      return ISO_CORNERS[clampIsoCorner(isoCorner)]!;
    case "front":
      return { x: 0, y: -1, z: 0 };
    case "back":
      return { x: 0, y: 1, z: 0 };
    case "left":
      return { x: -1, y: 0, z: 0 };
    case "right":
      return { x: 1, y: 0, z: 0 };
    case "top":
      return { x: 0, y: 0, z: 1 };
    case "bottom":
      return { x: 0, y: 0, z: -1 };
  }
}

/**
 * Camera up for lookAt. Top/Bottom cannot use +Z (parallel to the view).
 * Top → +Y, Bottom → −Y; all others → +Z.
 */
export function viewUp(id: ViewPresetId): Vec3 {
  if (id === "top") return { x: 0, y: 1, z: 0 };
  if (id === "bottom") return { x: 0, y: -1, z: 0 };
  return { x: 0, y: 0, z: 1 };
}

/**
 * Screen-right for a Three.js lookAt camera: normalize(up × towardViewer).
 */
export function viewRight(towardViewer: Vec3, up: Vec3): Vec3 {
  const c = cross(up, towardViewer);
  const len = Math.hypot(c.x, c.y, c.z);
  if (len < 1e-9) return { x: 1, y: 0, z: 0 };
  return { x: c.x / len, y: c.y / len, z: c.z / len };
}

export function viewFileStem(id: ViewPresetId | null): string {
  return id ?? "view";
}

const POLE_XY2 = 1e-16;

/**
 * Z-up turntable orbit. `dTheta` is azimuth around Z; `dPhi` is polar from +Z.
 * At the ±Z pole (Top/Bottom snap) azimuth is taken from −up (screen-down) so
 * the first tilt follows the drag. After any orbit, `up` is world +Z so
 * lookAt is not left rolled from a Top/Bottom snap. Phi is clamped off the
 * poles so +Z up is never parallel to the view.
 */
export function applyZUpOrbit(
  offset: Vec3,
  currentUp: Vec3,
  dTheta: number,
  dPhi: number,
  phiMin = 0.12,
  phiMax = Math.PI - 0.12,
): { offset: Vec3; up: Vec3 } {
  const radius = Math.hypot(offset.x, offset.y, offset.z);
  if (radius < 1e-12) {
    return { offset, up: DEFAULT_VIEW_UP };
  }
  const xy2 = offset.x * offset.x + offset.y * offset.y;
  let theta: number;
  if (xy2 < POLE_XY2) {
    const ux = -currentUp.x;
    const uy = -currentUp.y;
    theta =
      ux * ux + uy * uy < POLE_XY2 ? 0 : Math.atan2(uy, ux);
  } else {
    theta = Math.atan2(offset.y, offset.x);
  }
  let phi = Math.acos(Math.max(-1, Math.min(1, offset.z / radius)));
  theta -= dTheta;
  phi = Math.max(phiMin, Math.min(phiMax, phi + dPhi));
  const s = Math.sin(phi);
  return {
    offset: {
      x: radius * s * Math.cos(theta),
      y: radius * s * Math.sin(theta),
      z: radius * Math.cos(phi),
    },
    up: DEFAULT_VIEW_UP,
  };
}

/**
 * Orbit offset with +Z as the polar axis (turntable).
 * `dTheta` is azimuth around Z; `dPhi` is polar from +Z.
 */
export function orbitOffsetZUp(
  ox: number,
  oy: number,
  oz: number,
  dTheta: number,
  dPhi: number,
  phiMin = 0.12,
  phiMax = Math.PI - 0.12,
): Vec3 {
  return applyZUpOrbit(
    { x: ox, y: oy, z: oz },
    DEFAULT_VIEW_UP,
    dTheta,
    dPhi,
    phiMin,
    phiMax,
  ).offset;
}

export function length3(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

export function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}
