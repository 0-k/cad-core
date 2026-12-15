import { migrateDocument } from "../domain/migrate";
import type { CadDocument } from "../domain/types";

const KEY = "cad:autosave:v1";

export function saveAutosave(doc: CadDocument): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(doc));
  } catch {
    // quota / private mode
  }
}

export function loadAutosave(): CadDocument | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CadDocument;
    if (
      (parsed?.version !== 1 && parsed?.version !== 2) ||
      !Array.isArray(parsed.layers)
    ) {
      return null;
    }
    return migrateDocument(parsed);
  } catch {
    return null;
  }
}

export function clearAutosave(): void {
  localStorage.removeItem(KEY);
}
