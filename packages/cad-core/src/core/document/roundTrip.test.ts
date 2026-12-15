import { afterEach, describe, expect, it } from "vitest";
import { createDefaultDocument } from "../../domain/document";
import { migrateDocument } from "../../domain/migrate";
import { documentToJson, parseDocumentJson } from "../../io/json";
import {
  registerExtension,
  unregisterExtension,
} from "../extensions/registry";

afterEach(() => {
  unregisterExtension("parts");
});

describe("document unknown-field round-trip", () => {
  it("preserves unknown top-level fields through migrate and JSON", () => {
    const raw = {
      ...createDefaultDocument("round-trip"),
      pluginPayload: { version: 3, items: [1, 2] },
      customFlag: true,
    };
    const migrated = migrateDocument(raw as ReturnType<typeof createDefaultDocument>);
    expect(
      (migrated as typeof migrated & { pluginPayload: unknown }).pluginPayload,
    ).toEqual({ version: 3, items: [1, 2] });
    expect(
      (migrated as typeof migrated & { customFlag: boolean }).customFlag,
    ).toBe(true);

    const parsed = parseDocumentJson(documentToJson(migrated));
    expect(
      (parsed as typeof parsed & { pluginPayload: unknown }).pluginPayload,
    ).toEqual({ version: 3, items: [1, 2] });
    expect((parsed as typeof parsed & { customFlag: boolean }).customFlag).toBe(
      true,
    );
  });

  it("keeps optional parts-list and material maps as plain data", () => {
    const raw = {
      ...createDefaultDocument("parts"),
      bom: [
        {
          id: "bom-1",
          partNumber: "P1",
          name: "Pin",
          qty: 4,
          entityIds: [],
          featureIds: ["feat-1"],
          source: "file",
          sourceRef: "import.json",
        },
      ],
      materials: {
        "feat-1": { presetId: "steel-generic", note: "keep-if-unhooked" },
      },
    };
    const parsed = parseDocumentJson(JSON.stringify(raw));
    expect(parsed.bom?.[0]?.id).toBe("bom-1");
    expect(parsed.bom?.[0]?.source).toBe("file");
    expect(parsed.bom?.[0]?.sourceRef).toBe("import.json");
    expect(parsed.materials?.["feat-1"]).toBeTruthy();
  });

  it("lets a persist hook rewrite fields without dropping extras", () => {
    registerExtension({
      id: "parts",
      persist: {
        normalize: (doc) => ({
          ...doc,
          bom: (doc.bom ?? []).map((row) => ({ ...row, qty: row.qty || 1 })),
        }),
      },
    });
    const raw = {
      ...createDefaultDocument("hook"),
      mystery: "keep-me",
      bom: [
        {
          id: "b",
          partNumber: "",
          name: "X",
          qty: 0,
          entityIds: [],
          featureIds: [],
        },
      ],
    };
    const next = migrateDocument(raw);
    expect(next.bom?.[0]?.qty).toBe(1);
    expect((next as typeof next & { mystery: string }).mystery).toBe("keep-me");
  });
});
