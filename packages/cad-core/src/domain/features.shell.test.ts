/**
 * Shell feature domain: aliases, defaults, hash stability, migrate.
 */
import { describe, expect, it } from "vitest";
import { createDefaultDocument } from "./document";
import {
  addFeature,
  createExtrudeFeature,
  createShellFeature,
  createSketchFeature,
  featureLabel,
  featureParentId,
  isSolidFeature,
  listTerminalSolidIds,
  normalizeDocumentShellFeatures,
  normalizeShellFeature,
  removeFeature,
  shellDirectionOf,
  shellOffsetMm,
} from "./features";
import { migrateDocument } from "./migrate";
import { documentToJson, parseDocumentJson } from "../io/json";
import { hashFeatureSolid } from "../viewports/rebuildFeatures";
import type { ShellFeature } from "./types";

function seededExtrude() {
  let doc = createDefaultDocument("shell-domain");
  const sketch = createSketchFeature([]);
  sketch.id = "sk";
  doc = addFeature(doc, sketch);
  const extrude = createExtrudeFeature("sk", 20);
  extrude.id = "ex";
  doc = addFeature(doc, extrude);
  return { doc, extrude };
}

describe("createShellFeature", () => {
  it("defaults to 2 mm inward with no open faces", () => {
    const f = createShellFeature("ex");
    expect(f.kind).toBe("shell");
    expect(f.sourceFeatureId).toBe("ex");
    expect(f.thicknessMm).toBe(2);
    expect(f.direction).toBe("inward");
    expect(f.openFaceKeys).toBeUndefined();
    expect(f.faceIndices).toBeUndefined();
    expect(isSolidFeature(f)).toBe(true);
  });

  it("accepts legacy faceIndices array as the third argument", () => {
    const f = createShellFeature("ex", 3, [0, 2]);
    expect(f.thicknessMm).toBe(3);
    expect(f.faceIndices).toEqual([0, 2]);
    expect(f.direction).toBe("inward");
  });

  it("accepts direction and openFaceKeys opts", () => {
    const f = createShellFeature("ex", 1.5, {
      direction: "outward",
      openFaceKeys: ["11", "22", "11"],
    });
    expect(f.direction).toBe("outward");
    expect(f.openFaceKeys).toEqual(["11", "22"]);
    expect(featureLabel(f)).toBe("Shell 1.5 mm out 2 open");
  });
});

describe("normalizeShellFeature aliases", () => {
  it("maps targetBodyId → sourceFeatureId and thickness → thicknessMm", () => {
    const f = normalizeShellFeature({
      kind: "shell",
      id: "sh",
      targetBodyId: "body-1",
      thickness: 4,
      direction: "outward",
      openFaceKeys: ["42"],
    });
    expect(f).toMatchObject({
      id: "sh",
      kind: "shell",
      sourceFeatureId: "body-1",
      thicknessMm: 4,
      direction: "outward",
      openFaceKeys: ["42"],
    });
  });

  it("treats missing direction as inward and rejects non-positive thickness", () => {
    const f = normalizeShellFeature({
      kind: "shell",
      id: "sh",
      sourceFeatureId: "ex",
      thicknessMm: 0,
    });
    expect(f?.direction).toBe("inward");
    expect(f?.thicknessMm).toBe(2);
    expect(shellDirectionOf(f!)).toBe("inward");
  });

  it("prefers sourceFeatureId over targetBodyId when both exist", () => {
    const f = normalizeShellFeature({
      kind: "shell",
      id: "sh",
      sourceFeatureId: "keep",
      targetBodyId: "ignore",
      thicknessMm: 2,
    });
    expect(f?.sourceFeatureId).toBe("keep");
  });
});

describe("shellOffsetMm", () => {
  it("is negative for inward and positive for outward", () => {
    expect(shellOffsetMm(2, "inward")).toBe(-2);
    expect(shellOffsetMm(2, "outward")).toBe(2);
    expect(shellOffsetMm(-3, "inward")).toBe(-3);
  });
});

describe("document migrate + round-trip", () => {
  it("rewrites alias fields on migrate without dropping extras", () => {
    const { doc } = seededExtrude();
    const aliased = {
      ...doc,
      features: {
        ...doc.features,
        sh: {
          id: "sh",
          kind: "shell",
          targetBodyId: "ex",
          thickness: 2.5,
          openFaceKeys: ["7"],
        },
      },
      featureOrder: [...(doc.featureOrder ?? []), "sh"],
    };
    const migrated = migrateDocument(aliased as unknown as typeof doc);
    const shell = migrated.features?.sh as ShellFeature;
    expect(shell.sourceFeatureId).toBe("ex");
    expect(shell.thicknessMm).toBe(2.5);
    expect(shell.direction).toBe("inward");
    expect(shell.openFaceKeys).toEqual(["7"]);

    const parsed = parseDocumentJson(documentToJson(migrated));
    const again = parsed.features?.sh as ShellFeature;
    expect(again.sourceFeatureId).toBe("ex");
    expect(again.openFaceKeys).toEqual(["7"]);
  });

  it("leaves a legacy inward + faceIndices shell hash-stable", () => {
    const { doc: base } = seededExtrude();
    const shell = createShellFeature("ex", 2, [1]);
    shell.id = "sh";
    // Strip explicit default so it matches an old saved feature.
    const legacy: ShellFeature = {
      id: "sh",
      kind: "shell",
      name: "Shell",
      sourceFeatureId: "ex",
      thicknessMm: 2,
      faceIndices: [1],
    };
    const doc = addFeature(base, { ...shell, ...legacy, id: "sh" });
    const hash = hashFeatureSolid(doc, doc.features!.sh!);
    const normalized = normalizeDocumentShellFeatures(doc);
    expect(hash).toBe(
      hashFeatureSolid(normalized, normalized.features!.sh!),
    );
    expect(hash).toMatch(/^sh:sh:ex:2:1:0:/);
    expect(hash).not.toContain(":out:");
  });

  it("changes hash when direction or openFaceKeys change", () => {
    const { doc: base } = seededExtrude();
    const inward = createShellFeature("ex", 2);
    inward.id = "sh";
    const docIn = addFeature(base, inward);
    const hIn = hashFeatureSolid(docIn, docIn.features!.sh!);

    const outward = { ...inward, direction: "outward" as const };
    const docOut = addFeature(base, outward);
    const hOut = hashFeatureSolid(docOut, outward);
    expect(hOut).not.toBe(hIn);
    expect(hOut).toContain(":out:");

    const keyed = createShellFeature("ex", 2, { openFaceKeys: ["99"] });
    keyed.id = "sh";
    const docKey = addFeature(base, keyed);
    const hKey = hashFeatureSolid(docKey, keyed);
    expect(hKey).not.toBe(hIn);
    expect(hKey).toContain("99");
  });
});

describe("feature tree wiring", () => {
  it("nests under the source solid and consumes it", () => {
    const { doc: base } = seededExtrude();
    const shell = createShellFeature("ex", 2, { openFaceKeys: ["1"] });
    shell.id = "sh";
    const doc = addFeature(base, shell);
    expect(featureParentId(shell)).toBe("ex");
    expect(listTerminalSolidIds(doc)).toEqual(["sh"]);
  });

  it("drops the shell when the source feature is removed", () => {
    const { doc: base } = seededExtrude();
    const shell = createShellFeature("ex", 2);
    shell.id = "sh";
    let doc = addFeature(base, shell);
    doc = removeFeature(doc, "ex");
    expect(doc.features?.sh).toBeUndefined();
    expect(doc.features?.ex).toBeUndefined();
  });
});
