import { z } from "zod";
import type { EntityDraft, ExportFormat } from "./session.js";

export const vec2 = z.object({ x: z.number(), y: z.number() });
export const lineStyle = z.enum(["solid", "dashed", "center"]).optional();

export const entityDraft = z.discriminatedUnion("type", [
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

export const createDrawingSchema = { name: z.string().optional() };
export const addEntitiesSchema = { entities: z.array(entityDraft).min(1) };
export const listEntitiesSchema = {};
export const setTitleBlockSchema = {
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
};
export const runChecksSchema = {};
export const exportDrawingSchema = {
  format: z.enum(["json", "dxf", "svg"]),
};
export const helpSchema = {};

export type CreateDrawingArgs = z.infer<z.ZodObject<typeof createDrawingSchema>>;
export type AddEntitiesArgs = {
  entities: EntityDraft[];
};
export type SetTitleBlockArgs = z.infer<z.ZodObject<typeof setTitleBlockSchema>>;
export type ExportDrawingArgs = { format: ExportFormat };
