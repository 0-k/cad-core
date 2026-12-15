/**
 * Failed feature steps must not consume the last good body.
 */
import { describe, expect, it } from "vitest";
import { createDefaultDocument } from "./document";
import {
  addFeature,
  createExtrudeFeature,
  createFilletFeature,
  createHoleFeature,
  createShellFeature,
  createSketchFeature,
  featureParentId,
  lastGoodSolidId,
  listTerminalSolidIds,
} from "./features";
import type { FeatureSolid } from "../viewports/rebuildFeatures";
import {
  failedFeatureIds,
  terminalFeatureSolids,
} from "../viewports/rebuildFeatures";

function emptyMesh(): FeatureSolid["mesh"] {
  return { positions: new Float32Array(), indices: new Uint32Array() };
}

function filletHoleShellDoc() {
  let doc = createDefaultDocument("chain");
  const sketch = createSketchFeature([]);
  sketch.id = "sk";
  doc = addFeature(doc, sketch);
  const extrude = createExtrudeFeature("sk", 20);
  extrude.id = "ex";
  doc = addFeature(doc, extrude);
  const fillet = createFilletFeature("ex", 1);
  fillet.id = "fil";
  doc = addFeature(doc, fillet);
  const hole = createHoleFeature("fil", 10, 20, 0, 0, "top", 0);
  hole.id = "hole";
  doc = addFeature(doc, hole);
  const shell = createShellFeature("hole", 2);
  shell.id = "sh";
  doc = addFeature(doc, shell);
  return { doc, extrude, fillet, hole, shell };
}

describe("failed step keeps previous body exportable", () => {
  it("skips a failed shell so the hole body stays the terminal", () => {
    const { doc, hole, shell } = filletHoleShellDoc();
    expect(listTerminalSolidIds(doc)).toEqual([shell.id]);
    expect(listTerminalSolidIds(doc, { skipIds: [shell.id] })).toEqual([
      hole.id,
    ]);
  });

  it("walks back to the last good solid when the terminal has no body", () => {
    const { doc, hole, shell } = filletHoleShellDoc();
    expect(
      lastGoodSolidId(doc, shell.id, (id) => id === hole.id),
    ).toBe(hole.id);
  });

  it("terminalFeatureSolids + failed status exports the previous body", () => {
    const { doc, extrude, fillet, hole, shell } = filletHoleShellDoc();
    const solids: FeatureSolid[] = [
      {
        featureId: extrude.id,
        label: "Box",
        mesh: emptyMesh(),
        hash: "ex",
        engine: "occt",
      },
      {
        featureId: fillet.id,
        label: "Fillet",
        mesh: emptyMesh(),
        hash: "fil",
        engine: "occt",
      },
      {
        featureId: hole.id,
        label: "Hole",
        mesh: emptyMesh(),
        hash: "hole",
        engine: "occt",
      },
    ];
    const statuses = {
      [extrude.id]: { status: "ok" as const },
      [fillet.id]: { status: "ok" as const },
      [hole.id]: { status: "ok" as const },
      [shell.id]: { status: "failed" as const, message: "OCCT shell failed" },
    };
    expect(failedFeatureIds(statuses)).toEqual([shell.id]);
    const bodies = terminalFeatureSolids(doc, solids, statuses);
    expect(bodies.map((b) => b.featureId)).toEqual([hole.id]);
  });
});

describe("cut extrude consumes its target", () => {
  it("target is no longer a terminal body; cut is nested under the target", () => {
    let doc = createDefaultDocument("cut-consume");
    const sketch1 = createSketchFeature([]);
    sketch1.id = "sk1";
    doc = addFeature(doc, sketch1);
    const plate = createExtrudeFeature("sk1", 16);
    plate.id = "plate";
    doc = addFeature(doc, plate);
    const sketch2 = createSketchFeature([]);
    sketch2.id = "sk2";
    doc = addFeature(doc, sketch2);
    const cut = createExtrudeFeature("sk2", 16, "none", 0, {
      profileMode: "regions",
      op: "cut",
      targetFeatureId: "plate",
    });
    cut.id = "cut";
    doc = addFeature(doc, cut);
    expect(listTerminalSolidIds(doc)).toEqual(["cut"]);
    expect(featureParentId(cut, doc.featureOrder ?? [])).toBe("plate");
  });
});
