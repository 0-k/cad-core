import { describe, expect, it } from "vitest";
import {
  CONTEXT_MENU_DRAG_PX,
  beginContextMenuSession,
  createContextMenuSession,
  faceContextMenuKind,
  faceContextMenuSketchCaption,
  invalidateContextMenuSession,
  isLiveContextMenuSession,
  isRightClickWithoutDrag,
} from "./contextMenuGesture";

describe("3D context-menu click vs drag", () => {
  const down = { x: 100, y: 80 };

  it("opens the menu when movement is under the 4 px threshold", () => {
    expect(
      isRightClickWithoutDrag(down, { x: 103, y: 81 }),
    ).toBe(true);
    expect(CONTEXT_MENU_DRAG_PX).toBe(4);
  });

  it("treats a 4 px move as pan, not a menu click", () => {
    expect(isRightClickWithoutDrag(down, { x: 104, y: 80 })).toBe(false);
    expect(isRightClickWithoutDrag(down, { x: 100, y: 88 })).toBe(false);
  });

  it("shows no menu on empty space", () => {
    expect(faceContextMenuKind(null)).toBe("none");
    expect(faceContextMenuKind({ hasFace: false, planar: true })).toBe("none");
  });

  it("enables Sketch on this face only when the hit is planar", () => {
    expect(faceContextMenuKind({ hasFace: true, planar: true })).toBe("planar");
    expect(faceContextMenuKind({ hasFace: true, planar: false })).toBe(
      "nonPlanar",
    );
  });

  it("shows Face is not flat as on-item text, not only a tooltip", () => {
    expect(faceContextMenuSketchCaption("nonPlanar")).toEqual({
      label: "Sketch on this face",
      disabled: true,
      hint: "Face is not flat",
    });
    expect(faceContextMenuSketchCaption("planar").hint).toBeNull();
    expect(faceContextMenuSketchCaption("planar").disabled).toBe(false);
  });
});

describe("3D context-menu session token", () => {
  it("drops a stale lookup after a newer click", () => {
    const session = createContextMenuSession();
    const first = beginContextMenuSession(session);
    const second = beginContextMenuSession(session);
    expect(isLiveContextMenuSession(session, first)).toBe(false);
    expect(isLiveContextMenuSession(session, second)).toBe(true);
  });

  it("drops a stale lookup after Escape or outside click", () => {
    const session = createContextMenuSession();
    const token = beginContextMenuSession(session);
    invalidateContextMenuSession(session);
    expect(isLiveContextMenuSession(session, token)).toBe(false);
  });
});
