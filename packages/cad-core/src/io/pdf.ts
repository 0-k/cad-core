import { jsPDF } from "jspdf";
import { svg2pdf } from "svg2pdf.js";
import { entityBounds } from "../domain/bounds";
import { visibleEntities } from "../domain/document";
import { sheetExtentMm } from "../domain/sheet";
import type { CadDocument } from "../domain/types";
import { DEFAULT_SHEET } from "../domain/types";
import { documentToSvg } from "./svg";
import { triggerDownload } from "./json";

export type PrintLayout = {
  widthMm: number;
  heightMm: number;
  /** World AABB used for infinite view (document mode uses sheet 0..W×H). */
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  mode: "document" | "infinite";
};

/** Page size for PDF: full sheet in document mode, drawing bounds in infinite. */
export function printLayout(doc: CadDocument): PrintLayout {
  const sheet = doc.sheet ?? DEFAULT_SHEET();
  if (sheet.mode === "document") {
    const { width, height } = sheetExtentMm(
      sheet.size,
      sheet.orientation ?? "portrait",
    );
    return {
      widthMm: width,
      heightMm: height,
      minX: 0,
      minY: 0,
      maxX: width,
      maxY: height,
      mode: "document",
    };
  }

  const ents = visibleEntities(doc);
  const pad = 10;
  if (ents.length === 0) {
    return {
      widthMm: 210,
      heightMm: 297,
      minX: 0,
      minY: 0,
      maxX: 210,
      maxY: 297,
      mode: "infinite",
    };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const e of ents) {
    const b = entityBounds(e);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }
  minX -= pad;
  minY -= pad;
  maxX += pad;
  maxY += pad;
  return {
    widthMm: Math.max(1, maxX - minX),
    heightMm: Math.max(1, maxY - minY),
    minX,
    minY,
    maxX,
    maxY,
    mode: "infinite",
  };
}

/**
 * SVG sized for print/PDF. Document mode = sheet page; infinite = drawing AABB.
 * Reuses entity paths from `documentToSvg`, then rewrites the root viewBox.
 */
export function documentToPrintSvg(doc: CadDocument): {
  svg: string;
  layout: PrintLayout;
} {
  const layout = printLayout(doc);
  let svg = documentToSvg(doc);

  if (layout.mode === "document") {
    const { widthMm, heightMm } = layout;
    // Sheet coords: origin BL, +Y up. SVG flips Y → viewBox y = -height.
    const paper = `<rect x="0" y="${-heightMm}" width="${widthMm}" height="${heightMm}" fill="#ffffff" stroke="#cccccc" stroke-width="0.25" />`;
    svg = svg.replace(
      /<svg\b[^>]*>/,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${-heightMm} ${widthMm} ${heightMm}" width="${widthMm}mm" height="${heightMm}mm">`,
    );
    svg = svg.replace(
      /<g stroke-linecap="round" stroke-linejoin="round">/,
      `<g stroke-linecap="round" stroke-linejoin="round">\n    ${paper}`,
    );
  } else {
    const { minX, maxY, widthMm, heightMm } = layout;
    svg = svg.replace(
      /<svg\b[^>]*>/,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${-maxY} ${widthMm} ${heightMm}" width="${widthMm}mm" height="${heightMm}mm">`,
    );
  }

  return { svg, layout };
}

function safeName(name: string): string {
  return name.replace(/[^\w.-]+/g, "_") || "drawing";
}

/** Build a PDF blob (sheet page or full drawing). */
export async function documentToPdfBlob(doc: CadDocument): Promise<Blob> {
  const { svg, layout } = documentToPrintSvg(doc);
  const { widthMm, heightMm } = layout;
  const pdf = new jsPDF({
    orientation: widthMm >= heightMm ? "landscape" : "portrait",
    unit: "mm",
    format: [widthMm, heightMm],
    compress: true,
  });

  const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
  const el = parsed.documentElement;
  if (el.querySelector("parsererror")) {
    throw new Error("Failed to parse drawing SVG for PDF");
  }

  await svg2pdf(el, pdf, {
    x: 0,
    y: 0,
    width: widthMm,
    height: heightMm,
  });

  return pdf.output("blob");
}

export async function downloadPdf(doc: CadDocument): Promise<void> {
  const blob = await documentToPdfBlob(doc);
  triggerDownload(blob, `${safeName(doc.name)}.pdf`);
}

/** Download PDF and open the system print dialog for it. */
export async function printDocumentPdf(doc: CadDocument): Promise<void> {
  const blob = await documentToPdfBlob(doc);
  const url = URL.createObjectURL(blob);
  triggerDownload(blob, `${safeName(doc.name)}.pdf`);

  const w = window.open(url, "_blank", "noopener,noreferrer");
  if (!w) {
    URL.revokeObjectURL(url);
    return;
  }
  const revoke = () => URL.revokeObjectURL(url);
  w.addEventListener("load", () => {
    try {
      w.focus();
      w.print();
    } finally {
      window.setTimeout(revoke, 60_000);
    }
  });
  // Some browsers don't fire load for PDF plugin — still revoke later.
  window.setTimeout(revoke, 120_000);
}
