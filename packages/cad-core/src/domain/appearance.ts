/**
 * Optional body / face colors stored on CadDocument.appearance.
 * Appearance is not geometry: hashFeatureSolid must ignore these fields.
 */

import { faceKeyFromHash } from "./topology";
import type { CadAppearance, CadDocument } from "./types";

export type { CadAppearance };

/** Default shaded-body fill (matches Viewport3D SOLID_COLOR). */
export const DEFAULT_BODY_COLOR = "#6bcf8e";

/** Stable JSON key for a face color entry. */
export function appearanceFaceKey(featureId: string, faceKey: string): string {
  return `${featureId}:${faceKey}`;
}

/** Normalize a CSS hex color to lowercase `#rrggbb`, or null if invalid. */
export function normalizeCssHex(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  const m3 = /^#([0-9a-fA-F]{3})$/.exec(s);
  if (m3) {
    const [r, g, b] = m3[1]!;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  const m6 = /^#([0-9a-fA-F]{6})$/.exec(s);
  if (m6) return `#${m6[1]!}`.toLowerCase();
  return null;
}

export function cssHexToNumber(hex: string): number {
  const n = normalizeCssHex(hex);
  if (!n) return parseInt(DEFAULT_BODY_COLOR.slice(1), 16);
  return parseInt(n.slice(1), 16);
}

export function bodyColorOf(
  doc: CadDocument,
  featureId: string,
): string | undefined {
  const raw = doc.appearance?.bodies?.[featureId];
  return normalizeCssHex(raw) ?? undefined;
}

export function faceColorOf(
  doc: CadDocument,
  featureId: string,
  faceKey: string,
): string | undefined {
  const raw = doc.appearance?.faces?.[appearanceFaceKey(featureId, faceKey)];
  return normalizeCssHex(raw) ?? undefined;
}

/** Face hashes present on a tessellated solid (empty when groups are missing). */
export function knownFaceKeysFromGroups(
  faceGroups: Int32Array | undefined | null,
): Set<string> {
  const out = new Set<string>();
  if (!faceGroups) return out;
  for (let i = 0; i + 2 < faceGroups.length; i += 3) {
    out.add(faceKeyFromHash(faceGroups[i + 2]!));
  }
  return out;
}

/**
 * Display color for one face. Face color overrides body color overrides the
 * default. If `knownFaceKeys` is provided and does not contain `faceKey`, the
 * stored face color is ignored (unresolved ref after rebuild) — no throw.
 */
export function resolveFaceDisplayColor(
  doc: CadDocument,
  featureId: string,
  faceKey: string,
  knownFaceKeys?: Set<string> | null,
): string {
  const stored = faceColorOf(doc, featureId, faceKey);
  if (stored && (!knownFaceKeys || knownFaceKeys.has(faceKey))) return stored;
  return bodyColorOf(doc, featureId) ?? DEFAULT_BODY_COLOR;
}

export function resolveBodyDisplayColor(
  doc: CadDocument,
  featureId: string,
): string {
  return bodyColorOf(doc, featureId) ?? DEFAULT_BODY_COLOR;
}

function compactAppearance(
  appearance: CadAppearance | undefined,
): CadAppearance | undefined {
  const bodies = appearance?.bodies;
  const faces = appearance?.faces;
  const nextBodies =
    bodies && Object.keys(bodies).length > 0 ? bodies : undefined;
  const nextFaces = faces && Object.keys(faces).length > 0 ? faces : undefined;
  if (!nextBodies && !nextFaces) return undefined;
  const out: CadAppearance = {};
  if (nextBodies) out.bodies = nextBodies;
  if (nextFaces) out.faces = nextFaces;
  return out;
}

/** Set or clear a body color. `color` null/invalid clears the override. */
export function setBodyColor(
  doc: CadDocument,
  featureId: string,
  color: string | null,
): CadDocument {
  const hex = color == null ? null : normalizeCssHex(color);
  const bodies = { ...(doc.appearance?.bodies ?? {}) };
  if (hex) bodies[featureId] = hex;
  else delete bodies[featureId];
  return {
    ...doc,
    appearance: compactAppearance({
      bodies,
      faces: doc.appearance?.faces,
    }),
  };
}

/** Set or clear a face color. `color` null/invalid clears the override. */
export function setFaceColor(
  doc: CadDocument,
  featureId: string,
  faceKey: string,
  color: string | null,
): CadDocument {
  const hex = color == null ? null : normalizeCssHex(color);
  const faces = { ...(doc.appearance?.faces ?? {}) };
  const key = appearanceFaceKey(featureId, faceKey);
  if (hex) faces[key] = hex;
  else delete faces[key];
  return {
    ...doc,
    appearance: compactAppearance({
      bodies: doc.appearance?.bodies,
      faces,
    }),
  };
}

/**
 * Right-click Reset color: drop this face override if present, otherwise the
 * body override. Never throws.
 */
export function resetAppearanceColor(
  doc: CadDocument,
  featureId: string,
  faceKey?: string,
): CadDocument {
  if (faceKey && faceColorOf(doc, featureId, faceKey)) {
    return setFaceColor(doc, featureId, faceKey, null);
  }
  return setBodyColor(doc, featureId, null);
}

export type SceneAppearanceTarget =
  | { kind: "body"; featureId: string }
  | { kind: "face"; featureId: string; faceKey: string };

/**
 * Set or reset colors on many bodies/faces in one document update
 * (one undo step when the store commits the result).
 */
export function applySceneAppearance(
  doc: CadDocument,
  targets: readonly SceneAppearanceTarget[],
  color: string | null,
): CadDocument {
  let next = doc;
  for (const t of targets) {
    if (t.kind === "body") {
      next = setBodyColor(next, t.featureId, color);
    } else if (color == null) {
      next = resetAppearanceColor(next, t.featureId, t.faceKey);
    } else {
      next = setFaceColor(next, t.featureId, t.faceKey, color);
    }
  }
  return next;
}

/** True when any body or face color is set (SVG fill is then in-scope). */
export function documentHasCustomColors(doc: CadDocument): boolean {
  const a = doc.appearance;
  if (!a) return false;
  return (
    Object.keys(a.bodies ?? {}).length > 0 ||
    Object.keys(a.faces ?? {}).length > 0
  );
}
