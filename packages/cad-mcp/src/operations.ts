import { z, type ZodRawShape } from "zod";
import {
  buildOperationCheckReport,
  type OperationCheckReport,
} from "./checks.js";
import {
  addEntitiesSchema,
  createDrawingSchema,
  exportDrawingSchema,
  helpSchema,
  listEntitiesSchema,
  runChecksSchema,
  setTitleBlockSchema,
} from "./schemas.js";
import {
  ALL_OPERATIONS,
  DRAWING_OPERATIONS,
  HELP_TEXT,
  OPERATION_DESCRIPTIONS,
  isHelpOperation,
  normalizeOperationName,
  type CadOperation,
} from "./spec.js";
import {
  DrawingSession,
  type EntityDraft,
  type ExportFormat,
} from "./session.js";

export type { OperationCheckReport };

export type HelpResult = {
  op: "help" | "spec";
  grammar: string;
};

export type DrawingOpResult = {
  op: string;
  checks: OperationCheckReport;
  [key: string]: unknown;
};

export type OperationResult = HelpResult | DrawingOpResult;

type OpDef = {
  description: string;
  schema: ZodRawShape;
  run: (session: DrawingSession, args: Record<string, unknown>) => OperationResult;
};

function withChecks(
  session: DrawingSession,
  op: string,
  payload: Record<string, unknown>,
): DrawingOpResult {
  return {
    op,
    ...payload,
    checks: buildOperationCheckReport(session.doc),
  };
}

function asRecord(args: unknown): Record<string, unknown> {
  if (args && typeof args === "object" && !Array.isArray(args)) {
    return args as Record<string, unknown>;
  }
  return {};
}

export const OPERATION_DEFS: Record<CadOperation, OpDef> = {
  help: {
    description: OPERATION_DESCRIPTIONS.help,
    schema: helpSchema,
    run: () => ({ op: "help", grammar: HELP_TEXT }),
  },
  spec: {
    description: OPERATION_DESCRIPTIONS.spec,
    schema: helpSchema,
    run: () => ({ op: "spec", grammar: HELP_TEXT }),
  },
  create_drawing: {
    description: OPERATION_DESCRIPTIONS.create_drawing,
    schema: createDrawingSchema,
    run: (session, args) => {
      const name = typeof args.name === "string" ? args.name : "Untitled";
      const doc = session.createDrawing(name);
      return withChecks(session, "create_drawing", {
        name: doc.name,
        layer: doc.layers[0]?.name,
        entityCount: 0,
      });
    },
  },
  add_entities: {
    description: OPERATION_DESCRIPTIONS.add_entities,
    schema: addEntitiesSchema,
    run: (session, args) => {
      const parsed = z.object(addEntitiesSchema).parse(args);
      const result = session.addEntities(parsed.entities as EntityDraft[]);
      return withChecks(session, "add_entities", {
        ids: result.ids,
        entityCount: session.doc.entityOrder.length,
      });
    },
  },
  list_entities: {
    description: OPERATION_DESCRIPTIONS.list_entities,
    schema: listEntitiesSchema,
    run: (session) =>
      withChecks(session, "list_entities", {
        name: session.doc.name,
        entities: session.listEntities(),
      }),
  },
  set_title_block: {
    description: OPERATION_DESCRIPTIONS.set_title_block,
    schema: setTitleBlockSchema,
    run: (session, args) => {
      const parsed = z.object(setTitleBlockSchema).parse(args);
      const titleBlock = session.setTitleBlock(parsed);
      return withChecks(session, "set_title_block", { titleBlock });
    },
  },
  run_checks: {
    description: OPERATION_DESCRIPTIONS.run_checks,
    schema: runChecksSchema,
    run: (session) => {
      const result = session.runChecks();
      return withChecks(session, "run_checks", {
        text: result.text,
        reports: result.reports,
      });
    },
  },
  export_drawing: {
    description: OPERATION_DESCRIPTIONS.export_drawing,
    schema: exportDrawingSchema,
    run: (session, args) => {
      const parsed = z.object(exportDrawingSchema).parse(args);
      const exported = session.exportDrawing(parsed.format as ExportFormat);
      return withChecks(session, "export_drawing", {
        format: exported.format,
        body: exported.body,
      });
    },
  },
};

export const MCP_TOOL_NAMES = [...ALL_OPERATIONS];
export const CLI_COMMAND_NAMES = [...ALL_OPERATIONS];

export function runOperation(
  session: DrawingSession,
  name: string,
  rawArgs: unknown = {},
): OperationResult {
  const op = normalizeOperationName(name);
  if (!op) {
    throw new Error(
      `Unknown operation "${name}". Try: cad-mcp spec\n  cad-mcp help`,
    );
  }
  const def = OPERATION_DEFS[op];
  const args = z.object(def.schema).parse(asRecord(rawArgs ?? {}));
  return def.run(session, args);
}

export function isHelpResult(result: OperationResult): result is HelpResult {
  return isHelpOperation(result.op);
}

export function drawingOperationNames(): string[] {
  return [...DRAWING_OPERATIONS];
}
