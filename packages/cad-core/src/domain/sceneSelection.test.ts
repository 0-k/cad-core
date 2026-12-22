import { describe, expect, it } from "vitest";
import {
  applySceneClick,
  bodyClickSelectsFace,
  itemMatchesFilter,
  retainSceneSelectionForFilter,
  sceneSelectionCounts,
  sceneSelectionKey,
  selectedBodyFeatureIds,
  selectedSolidFeatureIds,
  shouldHoverFace,
  type SceneSelectionItem,
} from "./sceneSelection";

const bodyA: SceneSelectionItem = { kind: "body", featureId: "ex-a" };
const bodyB: SceneSelectionItem = { kind: "body", featureId: "ex-b" };
const faceA: SceneSelectionItem = {
  kind: "face",
  featureId: "ex-a",
  faceKey: "11",
};
const faceB: SceneSelectionItem = {
  kind: "face",
  featureId: "ex-b",
  faceKey: "22",
};
const sketchA: SceneSelectionItem = { kind: "sketch", featureId: "sk-a" };

describe("3D scene selection store helpers", () => {
  it("plain click replaces the selection", () => {
    expect(
      applySceneClick([bodyA], bodyB, { additive: false, filter: "body" }),
    ).toEqual([bodyB]);
  });

  it("Shift+click toggles a matching item", () => {
    const one = applySceneClick([], bodyA, { additive: true, filter: "body" });
    expect(one).toEqual([bodyA]);
    const two = applySceneClick(one, bodyB, { additive: true, filter: "body" });
    expect(two.map(sceneSelectionKey)).toEqual([
      "body:ex-a",
      "body:ex-b",
    ]);
    const back = applySceneClick(two, bodyA, {
      additive: true,
      filter: "body",
    });
    expect(back).toEqual([bodyB]);
  });

  it("empty click without Shift clears; with Shift keeps", () => {
    expect(
      applySceneClick([bodyA, bodyB], { kind: "empty" }, {
        additive: false,
        filter: "body",
      }),
    ).toEqual([]);
    expect(
      applySceneClick([bodyA, bodyB], { kind: "empty" }, {
        additive: true,
        filter: "body",
      }),
    ).toEqual([bodyA, bodyB]);
  });

  it("ignores picks that do not match the current filter", () => {
    expect(
      applySceneClick([bodyA], faceA, { additive: true, filter: "body" }),
    ).toEqual([bodyA]);
    expect(
      applySceneClick([faceA], bodyA, { additive: false, filter: "face" }),
    ).toEqual([faceA]);
    expect(itemMatchesFilter(faceA, "face")).toBe(true);
    expect(itemMatchesFilter(faceA, "body")).toBe(false);
    expect(itemMatchesFilter(sketchA, "sketch")).toBe(true);
    expect(itemMatchesFilter(sketchA, "edge")).toBe(false);
  });

  it("filter change keeps only matching items", () => {
    const mixed = [bodyA, faceA, sketchA];
    expect(retainSceneSelectionForFilter(mixed, "body")).toEqual([bodyA]);
    expect(retainSceneSelectionForFilter(mixed, "face")).toEqual([faceA]);
    expect(retainSceneSelectionForFilter(mixed, "sketch")).toEqual([sketchA]);
    expect(retainSceneSelectionForFilter(mixed, "edge")).toEqual([]);
  });

  it("counts per type and lists solid feature ids for highlight", () => {
    const items = [bodyA, bodyB, faceA, faceB, sketchA];
    expect(sceneSelectionCounts(items)).toEqual({
      bodyCount: 2,
      faceCount: 2,
      sketchCount: 1,
    });
    expect(selectedSolidFeatureIds(items).sort()).toEqual(["ex-a", "ex-b"]);
    expect(selectedBodyFeatureIds(items)).toEqual(["ex-a", "ex-b"]);
  });

  it("hovers faces of a selected body, or any face in face filter", () => {
    expect(shouldHoverFace("face", [], "ex-a")).toBe(true);
    expect(shouldHoverFace("body", [], "ex-a")).toBe(false);
    expect(shouldHoverFace("body", [bodyA], "ex-a")).toBe(true);
    expect(shouldHoverFace("body", [bodyA], "ex-b")).toBe(false);
    expect(shouldHoverFace("edge", [bodyA], "ex-a")).toBe(false);
    expect(shouldHoverFace("sketch", [bodyA], "ex-a")).toBe(false);
  });

  it("selects a face when clicking the already-selected body", () => {
    expect(bodyClickSelectsFace("body", [bodyA], "ex-a")).toBe(true);
    expect(bodyClickSelectsFace("body", [bodyA], "ex-b")).toBe(false);
    expect(bodyClickSelectsFace("face", [bodyA], "ex-a")).toBe(false);
    expect(bodyClickSelectsFace("body", [faceA], "ex-a")).toBe(false);
  });
});
