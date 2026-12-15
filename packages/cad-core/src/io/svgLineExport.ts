/**
 * Format hidden-line polylines as an SVG string with no background.
 * Input polylines are in view space (x right, y up), already projected.
 * SVG y is flipped. Units of the viewBox match the model (millimetres).
 */

export type Polyline2 = number[];

export type SvgLineExportOptions = {
  visible: Polyline2[];
  hidden?: Polyline2[];
  /** When false (default), hidden edges are omitted. */
  includeHidden?: boolean;
  stroke?: string;
  hiddenStroke?: string;
  /** Stroke width in viewBox units (model mm). */
  strokeWidth?: number;
  /** Padding around content in viewBox units. */
  margin?: number;
  /** Longer side of the SVG in CSS pixels. */
  maxPx?: number;
};

export type Extent2 = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

const SVG_NS = "http://www.w3.org/2000/svg";

export function polylineLength2d(line: Polyline2): number {
  let len = 0;
  for (let i = 0; i + 3 < line.length; i += 2) {
    len += Math.hypot(line[i + 2]! - line[i]!, line[i + 3]! - line[i + 1]!);
  }
  return len;
}

export function extentOfPolylines(lines: Polyline2[]): Extent2 | null {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let any = false;
  for (const line of lines) {
    for (let i = 0; i + 1 < line.length; i += 2) {
      const x = line[i]!;
      const y = line[i + 1]!;
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      any = true;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  if (!any) return null;
  return { minX, maxX, minY, maxY };
}

function polylineAttr(line: Polyline2, flipY: boolean): string {
  const parts: string[] = [];
  for (let i = 0; i + 1 < line.length; i += 2) {
    const x = line[i]!;
    const y = flipY ? -line[i + 1]! : line[i + 1]!;
    parts.push(`${fmt(x)},${fmt(y)}`);
  }
  return parts.join(" ");
}

function fmt(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const r = Math.round(n * 1e6) / 1e6;
  return String(r);
}

function usable(line: Polyline2): boolean {
  return line.length >= 4;
}

/**
 * SVG with no background `<rect>`, no gnomon, `fill="none"`, black visible
 * strokes. Empty input yields a valid 1×1 empty SVG.
 */
export function formatLineSvg(options: SvgLineExportOptions): string {
  const visible = options.visible.filter(usable);
  const includeHidden = options.includeHidden === true;
  const hidden = includeHidden
    ? (options.hidden ?? []).filter(usable)
    : [];
  const all = includeHidden ? [...visible, ...hidden] : visible;
  const ext = extentOfPolylines(all);
  if (!ext) {
    return [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<!-- millimetres; empty drawing -->`,
      `<svg xmlns="${SVG_NS}" viewBox="0 0 1 1" width="1" height="1" fill="none"></svg>`,
      ``,
    ].join("\n");
  }

  const contentW = Math.max(ext.maxX - ext.minX, 1e-6);
  const contentH = Math.max(ext.maxY - ext.minY, 1e-6);
  const margin =
    options.margin ?? Math.max(contentW, contentH) * 0.05;
  const vbX = ext.minX - margin;
  const vbY = -(ext.maxY + margin);
  const vbW = contentW + margin * 2;
  const vbH = contentH + margin * 2;
  const maxPx = options.maxPx ?? 800;
  const scale = maxPx / Math.max(vbW, vbH);
  const widthPx = Math.max(1, Math.round(vbW * scale));
  const heightPx = Math.max(1, Math.round(vbH * scale));
  const stroke = options.stroke ?? "#000";
  const hiddenStroke = options.hiddenStroke ?? "#999";
  const strokeWidth =
    options.strokeWidth ?? Math.max(Math.max(vbW, vbH) * 0.0025, 0.15);

  const visPolys = visible.map(
    (line) =>
      `<polyline points="${polylineAttr(line, true)}" fill="none" stroke="${stroke}" stroke-width="${fmt(strokeWidth)}" stroke-linecap="round" stroke-linejoin="round"/>`,
  );
  const hidPolys = hidden.map(
    (line) =>
      `<polyline points="${polylineAttr(line, true)}" fill="none" stroke="${hiddenStroke}" stroke-width="${fmt(strokeWidth)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${fmt(strokeWidth * 4)} ${fmt(strokeWidth * 2.5)}"/>`,
  );

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<!-- millimetres (model); width/height are CSS pixels at uniform scale; no fill rectangle -->`,
    `<svg xmlns="${SVG_NS}" viewBox="${fmt(vbX)} ${fmt(vbY)} ${fmt(vbW)} ${fmt(vbH)}" width="${widthPx}" height="${heightPx}" fill="none">`,
    ...visPolys.map((p) => `  ${p}`),
    ...hidPolys.map((p) => `  ${p}`),
    `</svg>`,
    ``,
  ].join("\n");
}
