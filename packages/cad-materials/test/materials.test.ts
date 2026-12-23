import { describe, expect, it } from "vitest";
import { createDefaultDocument } from "@materialssystems/cad-core/domain/document";
import type { CadDocument, CadFeature } from "@materialssystems/cad-core/domain/types";
import { assignmentOf, withAssignment } from "../src/assignment";
import { footprintPerKg, gridByCode, lowerFootprintSwaps, massKg, materialById, shapingPerKg, survivesOutdoors, type Basis } from "../src/materials";
import cases from "./reference-cases.json";

describe("matching", () => {
  it("gives the same results as the Python reference", () => {
    expect(cases.length).toBeGreaterThan(400);
    for (const c of cases) {
      const got = lowerFootprintSwaps(materialById(c.materialId)!, c.gco2ePerKwh, {
        basis: c.basis as Basis,
      });
      const label = `${c.materialId} ${c.basis} ${c.gco2ePerKwh}`;
      expect(got.map((m) => m.material.id), label).toEqual(c.matches.map((m) => m.id));
      got.forEach((m, i) => {
        expect(m.distance).toBeCloseTo(c.matches[i]!.distance, 9);
        expect(m.massRatio).toBeCloseTo(c.matches[i]!.massRatio, 9);
        expect(m.footprintRatio).toBeCloseTo(c.matches[i]!.footprintRatio, 9);
      });
    }
  });

  it("can keep to materials made the same way", () => {
    const abs = materialById("abs")!;
    for (const m of lowerFootprintSwaps(abs, 330, { sameProcess: true, limit: 50 })) {
      expect(m.material.processes.some((p) => abs.processes.includes(p))).toBe(true);
    }
  });

  it("can keep to outdoor and food-contact materials", () => {
    const pmma = materialById("pmma")!;
    const opts = { basis: "volume" as const, limit: 50 };
    const all = lowerFootprintSwaps(pmma, 330, opts);
    const outdoor = lowerFootprintSwaps(pmma, 330, { ...opts, outdoor: true });
    const food = lowerFootprintSwaps(pmma, 330, { ...opts, food: true });
    expect(outdoor.length).toBeLessThan(all.length);
    expect(outdoor.every((m) => survivesOutdoors(m.material))).toBe(true);
    expect(food.length).toBeGreaterThan(0);
    expect(food.every((m) => m.material.foodContact === "common")).toBe(true);
  });

  it("adds shaping for the country's electricity", () => {
    const abs = materialById("abs")!;
    expect(shapingPerKg(abs, "injection", 400)).toBeCloseTo(0.5, 9);
    expect(shapingPerKg(abs, undefined, 400)).toBe(0);
    expect(shapingPerKg(materialById("zinc-zamak3")!, "casting", 0)).toBeCloseTo(9 * 0.0561, 9);
  });

  it("works out mass and footprint", () => {
    const al = materialById("al-6061")!;
    expect(massKg(al, 1_000_000)).toBeCloseTo(2.7, 3);
    expect(footprintPerKg(al, gridByCode("PL")!.gco2ePerKwh)).toBeCloseTo(4.6 + 15 * 0.5886, 6);
  });
});

function docWithFillet(): CadDocument {
  const doc = createDefaultDocument("t");
  const feature = (f: object) => f as unknown as CadFeature;
  return {
    ...doc,
    features: {
      ex: feature({ id: "ex", kind: "extrude", sketchId: "sk", depthMm: 5 }),
      fi: feature({ id: "fi", kind: "fillet", sourceFeatureId: "ex", radiusMm: 1 }),
    },
    featureOrder: ["ex", "fi"],
  };
}

describe("assignment", () => {
  it("follows a body when a fillet gives it a new id", () => {
    const doc = withAssignment(docWithFillet(), "ex", { indexMaterialId: "abs", country: "FR" });
    expect(assignmentOf(doc, "fi")).toEqual({ indexMaterialId: "abs", country: "FR" });
  });

  it("stays cleared instead of inheriting again", () => {
    const doc = withAssignment(docWithFillet(), "ex", { indexMaterialId: "abs", country: "FR" });
    expect(assignmentOf(withAssignment(doc, "fi", null), "fi")).toBeNull();
  });

  it("keeps fields that belong to other hosts", () => {
    const doc = { ...docWithFillet(), materials: { ex: { presetId: "steel-generic" } } };
    expect(assignmentOf(doc, "ex")).toBeNull();
    const next = withAssignment(doc, "ex", { indexMaterialId: "abs", country: "DE" });
    expect(next.materials!.ex).toEqual({
      presetId: "steel-generic", indexMaterialId: "abs", country: "DE",
    });
  });

  it("drops a process the material cannot use", () => {
    const doc = withAssignment(docWithFillet(), "ex", {
      indexMaterialId: "abs", country: "DE", process: "injection",
    });
    expect(assignmentOf(doc, "ex")?.process).toBe("injection");
    const swapped = withAssignment(doc, "ex", {
      indexMaterialId: "oak", country: "DE", process: "injection",
    });
    expect(assignmentOf(swapped, "ex")).toEqual({ indexMaterialId: "oak", country: "DE" });
  });

  it("ignores broken values from a file", () => {
    const doc = {
      ...docWithFillet(),
      materials: { ex: { indexMaterialId: "abs", country: "??", gco2ePerKwh: -4 } },
    };
    expect(assignmentOf(doc, "ex")).toEqual({ indexMaterialId: "abs", country: "DE" });
    expect(assignmentOf({ ...doc, materials: { ex: { indexMaterialId: "gone" } } }, "ex")).toBeNull();
  });
});
