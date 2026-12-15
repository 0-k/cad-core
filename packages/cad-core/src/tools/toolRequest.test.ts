import { describe, expect, it } from "vitest";
import { toolGuide } from "./toolRequest";

describe("array / pattern tool-request fields", () => {
  it("pattern dialog exposes one field per axis", () => {
    const guide = toolGuide("pattern", {
      selectedCount: 1,
      draftPointCount: 0,
    });
    const fields = guide?.steps[0]?.input?.fields ?? [];
    expect(fields.map((f) => f.id)).toEqual([
      "countX",
      "spacingX",
      "countY",
      "spacingY",
    ]);
    expect(fields.every((f) => f.label.length > 0)).toBe(true);
    expect(fields.find((f) => f.id === "countY")?.label).toMatch(/Y/i);
    expect(fields.find((f) => f.id === "spacingY")?.label).toMatch(/Y/i);
  });

  it("2D array size and spacing are separate X/Y fields", () => {
    const size = toolGuide("array", {
      selectedCount: 1,
      draftPointCount: 0,
      hasPendingArray: false,
    });
    expect(size?.steps[1]?.input?.fields?.map((f) => f.id)).toEqual([
      "countX",
      "countY",
    ]);
    const spacing = toolGuide("array", {
      selectedCount: 1,
      draftPointCount: 1,
      hasPendingArray: true,
    });
    expect(spacing?.steps[3]?.input?.fields?.map((f) => f.id)).toEqual([
      "spacingX",
      "spacingY",
    ]);
    expect(size?.steps[1]?.input?.fields?.[1]?.label).toMatch(/Y/i);
    expect(spacing?.steps[3]?.input?.fields?.[1]?.label).toMatch(/Y/i);
  });
});
