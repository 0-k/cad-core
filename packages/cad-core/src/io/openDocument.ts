import type { CadDocument } from "../domain/types";
import { formatDxfSkipReport, importDxf, type DxfSkipCount } from "./dxfImport";
import { isBinaryDxf } from "./dxfParse";
import { parseDocumentJson } from "./json";

export type OpenDocumentResult = {
  document: CadDocument;
  format: "json" | "dxf";
  skipped: DxfSkipCount[];
  notes: string[];
};

export function formatOpenReport(result: OpenDocumentResult): string | null {
  if (result.format !== "dxf") return null;
  const text = formatDxfSkipReport(result.skipped, result.notes);
  return text || null;
}

export function looksLikeDxf(text: string, filename?: string): boolean {
  if (filename?.toLowerCase().endsWith(".dxf")) return true;
  if (isBinaryDxf(text)) return true;
  const t = text.trimStart();
  if (t.startsWith("{") || t.startsWith("[")) return false;
  const head = t.slice(0, 200).toUpperCase();
  return head.includes("SECTION") || head.includes("EOF");
}

/**
 * Open a saved drawing from JSON or ASCII DXF.
 * Binary DXF is rejected with a conversion hint.
 */
export function openDocumentText(
  text: string,
  filename?: string,
): OpenDocumentResult {
  if (isBinaryDxf(text)) {
    throw new Error(
      "Binary DXF is not supported. Save as ASCII DXF, or convert DWG to ASCII DXF with an outside converter.",
    );
  }
  const lower = filename?.toLowerCase() ?? "";
  const preferJson = lower.endsWith(".json");
  const preferDxf = lower.endsWith(".dxf");
  const trimmed = text.trimStart();

  if (preferJson || (!preferDxf && trimmed.startsWith("{"))) {
    return {
      document: parseDocumentJson(text),
      format: "json",
      skipped: [],
      notes: [],
    };
  }
  if (preferDxf || looksLikeDxf(text, filename)) {
    return importDxf(text, { name: filename });
  }
  return {
    document: parseDocumentJson(text),
    format: "json",
    skipped: [],
    notes: [],
  };
}
