import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseCliArgs, runCli } from "./cli.js";
import { HELP_TEXT } from "./spec.js";

function capture(argv: string[]) {
  const out: string[] = [];
  const err: string[] = [];
  const code = runCli(argv, {
    stdout: (t) => out.push(t),
    stderr: (t) => err.push(t),
  });
  return { code, stdout: out.join(""), stderr: err.join("") };
}

describe("CLI", () => {
  it("parses flags into the same args the MCP tools use", () => {
    expect(parseCliArgs(["create_drawing", "--name", "bracket"])).toMatchObject({
      op: "create_drawing",
      args: { name: "bracket" },
    });
    expect(parseCliArgs(["create-drawing", "--name", "bracket"]).op).toBe(
      "create_drawing",
    );
    const entities = [
      { type: "rect", origin: { x: 10, y: 10 }, width: 40, height: 20 },
    ];
    expect(
      parseCliArgs(["add_entities", "--json", JSON.stringify({ entities })]),
    ).toMatchObject({
      op: "add_entities",
      args: { entities },
    });
    expect(
      parseCliArgs(["add_entities", "--json", JSON.stringify(entities)]),
    ).toMatchObject({
      op: "add_entities",
      args: { entities },
    });
    expect(
      parseCliArgs([
        "set_title_block",
        "--title",
        "Bracket",
        "--drawingNo",
        "DRW-1",
      ]),
    ).toMatchObject({
      op: "set_title_block",
      args: { title: "Bracket", drawingNo: "DRW-1" },
    });
    expect(parseCliArgs(["export_drawing", "--format", "dxf"])).toMatchObject({
      op: "export_drawing",
      args: { format: "dxf" },
    });
  });

  it("prints grammar for help without writing a drawing file", () => {
    const dir = mkdtempSync(join(tmpdir(), "cad-mcp-"));
    const doc = join(dir, "missing.json");
    const result = capture(["help", "--doc", doc]);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("create_drawing");
    expect(result.stdout).toBe(HELP_TEXT.endsWith("\n") ? HELP_TEXT : `${HELP_TEXT}\n`);
  });

  it("persists a drawing across create, add, list, and export", () => {
    const dir = mkdtempSync(join(tmpdir(), "cad-mcp-"));
    const doc = join(dir, "part.json");
    const created = capture([
      "create_drawing",
      "--name",
      "bracket",
      "--doc",
      doc,
    ]);
    expect(created.code).toBe(0);
    const createdJson = JSON.parse(created.stdout) as {
      op: string;
      checks: { boundingBox: { couldNotCheck?: string } };
    };
    expect(createdJson.op).toBe("create_drawing");
    expect(createdJson.checks.boundingBox.couldNotCheck).toMatch(/No entities/i);

    const added = capture([
      "add_entities",
      "--doc",
      doc,
      "--json",
      JSON.stringify({
        entities: [
          {
            type: "line",
            start: { x: 0, y: 0 },
            end: { x: 40, y: 0 },
          },
        ],
      }),
    ]);
    expect(added.code).toBe(0);
    const addedJson = JSON.parse(added.stdout) as {
      ids: string[];
      checks: { outlines: { open: Array<{ type: string }> } };
    };
    expect(addedJson.ids).toHaveLength(1);
    expect(addedJson.checks.outlines.open.map((e) => e.type)).toEqual(["line"]);

    const listed = capture(["list_entities", "--doc", doc]);
    expect(listed.code).toBe(0);
    const listedJson = JSON.parse(listed.stdout) as {
      name: string;
      entities: Array<{ type: string }>;
    };
    expect(listedJson.name).toBe("bracket");
    expect(listedJson.entities.map((e) => e.type)).toEqual(["line"]);

    const exported = capture([
      "export_drawing",
      "--doc",
      doc,
      "--format",
      "dxf",
    ]);
    expect(exported.code).toBe(0);
    const exportedJson = JSON.parse(exported.stdout) as { body: string };
    expect(exportedJson.body).toMatch(/LINE/);

    const saved = JSON.parse(readFileSync(doc, "utf8")) as { name: string };
    expect(saved.name).toBe("bracket");
  });

  it("fails fast with an example when required flags are missing", () => {
    const missingJson = capture(["add_entities"]);
    expect(missingJson.code).toBe(1);
    expect(missingJson.stderr).toMatch(/add_entities --json/);

    const missingFormat = capture(["export_drawing"]);
    expect(missingFormat.code).toBe(1);
    expect(missingFormat.stderr).toMatch(/export_drawing --format/);

    const unknown = capture(["explode"]);
    expect(unknown.code).toBe(1);
    expect(unknown.stderr).toMatch(/cad-mcp spec/);
  });
});
