import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { occtOutsideBrowserStatus } from "./occtSupport.js";
import {
  DrawingSession,
  type EntityDraft,
  type ExportFormat,
} from "./session.js";

const vec2 = z.object({ x: z.number(), y: z.number() });
const lineStyle = z.enum(["solid", "dashed", "center"]).optional();

const entityDraft = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("line"),
    start: vec2,
    end: vec2,
    layer: z.string().optional(),
    lineStyle,
  }),
  z.object({
    type: z.literal("circle"),
    center: vec2,
    radius: z.number(),
    layer: z.string().optional(),
    lineStyle,
  }),
  z.object({
    type: z.literal("arc"),
    center: vec2,
    radius: z.number(),
    startAngle: z.number(),
    endAngle: z.number(),
    ccw: z.boolean().optional(),
    layer: z.string().optional(),
    lineStyle,
  }),
  z.object({
    type: z.literal("polyline"),
    vertices: z.array(vec2).min(2),
    closed: z.boolean().optional(),
    layer: z.string().optional(),
    lineStyle,
  }),
  z.object({
    type: z.literal("spline"),
    controlPoints: z.array(vec2).min(2),
    closed: z.boolean().optional(),
    layer: z.string().optional(),
    lineStyle,
  }),
  z.object({
    type: z.literal("text"),
    origin: vec2,
    content: z.string(),
    heightMm: z.number().optional(),
    rotationDeg: z.number().optional(),
    layer: z.string().optional(),
  }),
  z.object({
    type: z.literal("dimension"),
    from: vec2,
    to: vec2,
    offset: z.number().optional(),
    shownText: z.string().optional(),
    layer: z.string().optional(),
  }),
  z.object({
    type: z.literal("rect"),
    origin: vec2,
    width: z.number(),
    height: z.number(),
    layer: z.string().optional(),
    lineStyle,
  }),
]);

function textResult(payload: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text:
          typeof payload === "string" ? payload : JSON.stringify(payload, null, 2),
      },
    ],
  };
}

export function createCadToolServer(session = new DrawingSession()): McpServer {
  const occt = occtOutsideBrowserStatus();
  const server = new McpServer({
    name: "cad-core-agent",
    version: "0.1.0",
  });

  server.tool(
    "create_drawing",
    "Create a new empty cad-core drawing and make it the current session document.",
    { name: z.string().optional() },
    async ({ name }) => {
      const doc = session.createDrawing(name ?? "Untitled");
      return textResult({
        name: doc.name,
        layer: doc.layers[0]?.name,
        entityCount: 0,
      });
    },
  );

  server.tool(
    "add_entities",
    "Add 2D entities to the current drawing (line, circle, arc, polyline, spline, text, dimension, rect).",
    { entities: z.array(entityDraft).min(1) },
    async ({ entities }) => {
      const result = session.addEntities(entities as EntityDraft[]);
      return textResult({
        ids: result.ids,
        entityCount: session.doc.entityOrder.length,
      });
    },
  );

  server.tool(
    "list_entities",
    "List entities in the current drawing (id, type, layer).",
    {},
    async () => {
      return textResult({
        name: session.doc.name,
        entities: session.listEntities(),
      });
    },
  );

  server.tool(
    "set_title_block",
    "Set DIN 6771 title-block fields on the current drawing. Omit fields to leave them unchanged.",
    {
      title: z.string().optional(),
      drawingNo: z.string().optional(),
      bearb: z.string().optional(),
      gepr: z.string().optional(),
      company: z.string().optional(),
      scale: z.string().optional(),
      surface: z.string().optional(),
      zulAbw: z.string().optional(),
      sheet: z.string().optional(),
      revision: z.string().optional(),
    },
    async (fields) => {
      const titleBlock = session.setTitleBlock(fields);
      return textResult({ titleBlock });
    },
  );

  server.tool(
    "run_checks",
    "Run drawing checks: empty title-block fields, entities outside the sheet, nearly-closed open outlines, dimension value mismatches, duplicates.",
    {},
    async () => {
      const result = session.runChecks();
      return textResult(result);
    },
  );

  server.tool(
    "export_drawing",
    "Export the current drawing as JSON, ASCII DXF, or SVG. PDF/STEP/3D are not offered.",
    { format: z.enum(["json", "dxf", "svg"]) },
    async ({ format }) => {
      const exported = session.exportDrawing(format as ExportFormat);
      return textResult({
        format: exported.format,
        body: exported.body,
        occt: occt.available
          ? undefined
          : { step: false, solid3d: false, reason: occt.reason },
      });
    },
  );

  return server;
}
