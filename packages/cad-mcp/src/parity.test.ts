import { describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { z } from "zod";
import { parseCliArgs, runCli } from "./cli.js";
import {
  CLI_COMMAND_NAMES,
  MCP_TOOL_NAMES,
  OPERATION_DEFS,
  isHelpResult,
  runOperation,
} from "./operations.js";
import { createCadToolServer, mcpToolNames } from "./server.js";
import { DrawingSession } from "./session.js";
import {
  ALL_OPERATIONS,
  DRAWING_OPERATIONS,
  HELP_TEXT,
} from "./spec.js";
import { OPERATION_CHECK_KEYS } from "./checks.js";

const SAMPLE_ENTITIES = [
  {
    type: "circle" as const,
    center: { x: 20, y: 20 },
    radius: 5,
  },
  {
    type: "line" as const,
    start: { x: 0, y: 0 },
    end: { x: 40, y: 0 },
  },
  {
    type: "dimension" as const,
    from: { x: 0, y: 0 },
    to: { x: 40, y: 0 },
    shownText: "40",
  },
];

function stripVolatile(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripVolatile);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "id" || k === "ids" || k === "entityIds" || k === "body") continue;
      out[k] = stripVolatile(v);
    }
    return out;
  }
  return value;
}

describe("CLI / MCP parity", () => {
  it("exposes the same operation names on both front-ends", () => {
    expect(MCP_TOOL_NAMES).toEqual([...ALL_OPERATIONS]);
    expect(CLI_COMMAND_NAMES).toEqual([...ALL_OPERATIONS]);
    expect(mcpToolNames()).toEqual([...ALL_OPERATIONS]);
    expect(new Set(MCP_TOOL_NAMES)).toEqual(new Set(CLI_COMMAND_NAMES));
  });

  it("parses CLI flags into the same args runOperation uses for MCP", () => {
    const cases: Array<{ argv: string[]; args: Record<string, unknown> }> = [
      { argv: ["create_drawing", "--name", "bracket"], args: { name: "bracket" } },
      {
        argv: ["add_entities", "--json", JSON.stringify({ entities: SAMPLE_ENTITIES })],
        args: { entities: SAMPLE_ENTITIES },
      },
      { argv: ["list_entities"], args: {} },
      {
        argv: ["set_title_block", "--title", "Bracket", "--company", "Example"],
        args: { title: "Bracket", company: "Example" },
      },
      { argv: ["run_checks"], args: {} },
      { argv: ["export_drawing", "--format", "svg"], args: { format: "svg" } },
      { argv: ["help"], args: {} },
      { argv: ["spec"], args: {} },
    ];

    for (const { argv, args } of cases) {
      const parsed = parseCliArgs(argv);
      expect(parsed.op).toBe(argv[0]);
      expect(parsed.args).toEqual(args);
      const schemaParsed = z.object(OPERATION_DEFS[parsed.op].schema).parse(parsed.args);
      expect(schemaParsed).toEqual(args);

      const mcpSession = new DrawingSession();
      const cliSession = new DrawingSession();
      mcpSession.createDrawing("parity");
      cliSession.createDrawing("parity");
      const mcpResult = runOperation(mcpSession, parsed.op, args);
      const cliResult = runOperation(cliSession, parsed.op, parsed.args);
      if (isHelpResult(mcpResult) && isHelpResult(cliResult)) {
        expect(mcpResult.grammar).toBe(HELP_TEXT);
        expect(cliResult.grammar).toBe(mcpResult.grammar);
        continue;
      }
      expect(stripVolatile(mcpResult)).toEqual(stripVolatile(cliResult));
    }
  });

  it("returns the same check-report keys after each drawing operation on both paths", () => {
    for (const op of DRAWING_OPERATIONS) {
      const args =
        op === "add_entities"
          ? { entities: SAMPLE_ENTITIES }
          : op === "export_drawing"
            ? { format: "json" }
            : op === "create_drawing"
              ? { name: "p" }
              : op === "set_title_block"
                ? { title: "P" }
                : {};
      const argv =
        op === "add_entities"
          ? ["add_entities", "--json", JSON.stringify(args)]
          : op === "export_drawing"
            ? ["export_drawing", "--format", "json"]
            : op === "create_drawing"
              ? ["create_drawing", "--name", "p"]
              : op === "set_title_block"
                ? ["set_title_block", "--title", "P"]
                : [op];

      const parsed = parseCliArgs(argv);
      expect(parsed.op).toBe(op);

      const session = new DrawingSession();
      session.createDrawing("p");
      const result = runOperation(session, parsed.op, parsed.args);
      expect(isHelpResult(result)).toBe(false);
      if (isHelpResult(result)) continue;
      expect(result.op).toBe(op);
      expect(Object.keys(result.checks)).toEqual([...OPERATION_CHECK_KEYS]);
    }
  });

  it("MCP server lists the same tools and returns the same help + check shape as the CLI", async () => {
    const session = new DrawingSession();
    const server = createCadToolServer(session);
    const client = new Client({ name: "cad-mcp-test", version: "0.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([
      client.connect(clientTransport),
      server.connect(serverTransport),
    ]);

    const listed = await client.listTools();
    expect(listed.tools.map((t) => t.name).sort()).toEqual(
      [...ALL_OPERATIONS].sort(),
    );

    const help = await client.callTool({ name: "spec", arguments: {} });
    const helpText = (help.content as Array<{ type: string; text: string }>)
      .map((c) => c.text)
      .join("");
    expect(helpText).toBe(HELP_TEXT);

    await client.callTool({
      name: "create_drawing",
      arguments: { name: "bracket" },
    });
    const added = await client.callTool({
      name: "add_entities",
      arguments: { entities: SAMPLE_ENTITIES },
    });
    const addedText = (added.content as Array<{ type: string; text: string }>)[0]
      ?.text;
    const addedJson = JSON.parse(addedText ?? "{}") as {
      op: string;
      checks: Record<string, unknown>;
    };
    expect(addedJson.op).toBe("add_entities");
    expect(Object.keys(addedJson.checks)).toEqual([...OPERATION_CHECK_KEYS]);

    const dirChunks: string[] = [];
    const { mkdtempSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const doc = join(mkdtempSync(join(tmpdir(), "cad-mcp-")), "p.json");
    expect(
      runCli(["create_drawing", "--name", "bracket", "--doc", doc], {
        stdout: (t) => dirChunks.push(t),
        stderr: () => {},
      }),
    ).toBe(0);
    dirChunks.length = 0;
    expect(
      runCli(
        [
          "add_entities",
          "--doc",
          doc,
          "--json",
          JSON.stringify({ entities: SAMPLE_ENTITIES }),
        ],
        {
          stdout: (t) => dirChunks.push(t),
          stderr: () => {},
        },
      ),
    ).toBe(0);
    const cliJson = JSON.parse(dirChunks.join("")) as {
      op: string;
      checks: Record<string, unknown>;
    };
    expect(cliJson.op).toBe(addedJson.op);
    expect(Object.keys(cliJson.checks)).toEqual(Object.keys(addedJson.checks));

    await client.close();
    await server.close();
  });
});
