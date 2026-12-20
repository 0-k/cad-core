import { existsSync, readFileSync, writeFileSync } from "node:fs";
import {
  documentToJson,
  parseDocumentJson,
} from "@materialssystems/cad-core/headless";
import { runOperation, isHelpResult } from "./operations.js";
import { DrawingSession } from "./session.js";
import {
  DEFAULT_DOC_FILE,
  HELP_TEXT,
  normalizeOperationName,
  type CadOperation,
} from "./spec.js";

const TITLE_FLAGS = [
  "title",
  "drawingNo",
  "bearb",
  "gepr",
  "company",
  "scale",
  "surface",
  "zulAbw",
  "sheet",
  "revision",
] as const;

export type CliIo = {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
};

const defaultIo: CliIo = {
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text),
};

export type ParsedCli = {
  op: CadOperation;
  args: Record<string, unknown>;
  docPath: string;
};

function fail(message: string, example?: string): never {
  const extra = example ? `\n  ${example}` : "";
  throw new Error(`${message}${extra}`);
}

function parseJsonValue(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    fail(`Invalid JSON: ${raw}`, `cad-mcp add_entities --json '{"entities":[...]}'`);
  }
}

/**
 * Parse non-interactive CLI argv into an operation name + JSON args.
 * Flags only; no prompts.
 */
export function parseCliArgs(argv: string[]): ParsedCli {
  if (argv.length === 0) {
    fail("Missing operation.", "cad-mcp spec");
  }
  const op = normalizeOperationName(argv[0]!);
  if (!op) {
    fail(
      `Unknown operation "${argv[0]}".`,
      "cad-mcp spec\n  cad-mcp create_drawing --name bracket",
    );
  }

  const args: Record<string, unknown> = {};
  let docPath = DEFAULT_DOC_FILE;
  const rest = argv.slice(1);

  for (let i = 0; i < rest.length; i++) {
    const tok = rest[i]!;
    if (tok === "--help" || tok === "-h") {
      return { op: "help", args: {}, docPath };
    }
    if (!tok.startsWith("--")) {
      fail(
        `Unexpected argument "${tok}". Use flags only.`,
        `cad-mcp ${op} --help`,
      );
    }
    const key = tok.slice(2);
    const next = rest[i + 1];
    const hasValue = next !== undefined && !next.startsWith("--");
    if (key === "doc") {
      if (!hasValue) fail("Missing value for --doc.", "cad-mcp list_entities --doc drawing.json");
      docPath = next!;
      i += 1;
      continue;
    }
    if (key === "json") {
      if (!hasValue) fail("Missing value for --json.", `cad-mcp ${op} --json '{"entities":[...]}'`);
      const parsed = parseJsonValue(next!);
      if (op === "add_entities" && Array.isArray(parsed)) {
        args.entities = parsed;
      } else if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        Object.assign(args, parsed);
      } else {
        fail(
          "--json must be an object (or an entities array for add_entities).",
          `cad-mcp add_entities --json '{"entities":[{"type":"line","start":{"x":0,"y":0},"end":{"x":10,"y":0}}]}'`,
        );
      }
      i += 1;
      continue;
    }
    if (key === "name" || key === "format" || TITLE_FLAGS.includes(key as (typeof TITLE_FLAGS)[number])) {
      if (!hasValue) fail(`Missing value for --${key}.`, `cad-mcp ${op} --${key} <value>`);
      args[key] = next;
      i += 1;
      continue;
    }
    fail(`Unknown flag --${key}.`, "cad-mcp spec");
  }

  if (op === "add_entities" && args.entities === undefined) {
    fail(
      "add_entities needs --json with entities.",
      `cad-mcp add_entities --json '{"entities":[{"type":"line","start":{"x":0,"y":0},"end":{"x":10,"y":0}}]}'`,
    );
  }
  if (op === "export_drawing" && args.format === undefined) {
    fail(
      "export_drawing needs --format json|dxf|svg.",
      "cad-mcp export_drawing --format dxf",
    );
  }

  return { op, args, docPath };
}

function loadSession(docPath: string): DrawingSession {
  if (!existsSync(docPath)) {
    return new DrawingSession();
  }
  const raw = readFileSync(docPath, "utf8");
  return new DrawingSession(parseDocumentJson(raw));
}

function saveSession(session: DrawingSession, docPath: string): void {
  writeFileSync(docPath, documentToJson(session.doc), "utf8");
}

export function runCli(argv: string[], io: CliIo = defaultIo): number {
  try {
    const parsed = parseCliArgs(argv);
    if (parsed.op === "help" || parsed.op === "spec") {
      const result = runOperation(new DrawingSession(), parsed.op, {});
      const grammar = isHelpResult(result) ? result.grammar : HELP_TEXT;
      io.stdout(grammar.endsWith("\n") ? grammar : `${grammar}\n`);
      return 0;
    }
    const session = loadSession(parsed.docPath);
    const result = runOperation(session, parsed.op, parsed.args);
    saveSession(session, parsed.docPath);
    io.stdout(`${JSON.stringify(result, null, 2)}\n`);
    return 0;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    io.stderr(`${message}\n`);
    return 1;
  }
}

export function isMcpStdioInvocation(argv: string[]): boolean {
  if (argv.length === 0) return true;
  return argv[0] === "--stdio";
}
