import { migrateDocument } from "../domain/migrate";
import type { CadDocument } from "../domain/types";

export function documentToJson(doc: CadDocument): string {
  return JSON.stringify(doc, null, 2);
}

export function parseDocumentJson(raw: string): CadDocument {
  const parsed = JSON.parse(raw) as CadDocument;
  if (parsed?.version !== 1 && parsed?.version !== 2) {
    throw new Error("Unsupported document version");
  }
  if (!parsed.layers?.length) {
    throw new Error("Document has no layers");
  }
  return migrateDocument(parsed);
}

export function downloadJson(doc: CadDocument): void {
  const blob = new Blob([documentToJson(doc)], { type: "application/json" });
  triggerDownload(blob, `${safeName(doc.name)}.json`);
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function safeName(name: string): string {
  return name.replace(/[^\w.-]+/g, "_") || "drawing";
}
