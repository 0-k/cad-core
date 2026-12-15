/** Right-drag is pan; open a context menu only when movement stays under this. */
export const CONTEXT_MENU_DRAG_PX = 4;

/** Generation token so a stale `occtFaceInfo` cannot open the menu. */
export type ContextMenuSession = { seq: number };

export function createContextMenuSession(): ContextMenuSession {
  return { seq: 0 };
}

/** Invalidate in-flight lookups (newer click, Escape, outside click). */
export function invalidateContextMenuSession(
  session: ContextMenuSession,
): number {
  session.seq += 1;
  return session.seq;
}

export function beginContextMenuSession(session: ContextMenuSession): number {
  return invalidateContextMenuSession(session);
}

export function isLiveContextMenuSession(
  session: ContextMenuSession,
  token: number,
): boolean {
  return token === session.seq;
}

/** True when a right-button press did not travel far enough to count as pan. */
export function isRightClickWithoutDrag(
  down: { x: number; y: number },
  up: { x: number; y: number },
  thresholdPx = CONTEXT_MENU_DRAG_PX,
): boolean {
  return Math.hypot(up.x - down.x, up.y - down.y) < thresholdPx;
}

export type FaceContextMenuKind = "none" | "planar" | "nonPlanar";

/**
 * What the 3D context menu should show for a right-click hit.
 * Empty space → no menu. Non-planar face → disabled "Sketch on this face".
 */
export function faceContextMenuKind(hit: {
  hasFace: boolean;
  planar: boolean;
} | null): FaceContextMenuKind {
  if (!hit?.hasFace) return "none";
  return hit.planar ? "planar" : "nonPlanar";
}

/** Visible caption for Sketch on this face (hint is on-item text, not a tooltip). */
export function faceContextMenuSketchCaption(kind: FaceContextMenuKind): {
  label: string;
  disabled: boolean;
  hint: string | null;
} {
  if (kind === "nonPlanar") {
    return {
      label: "Sketch on this face",
      disabled: true,
      hint: "Face is not flat",
    };
  }
  return {
    label: "Sketch on this face",
    disabled: kind !== "planar",
    hint: null,
  };
}
