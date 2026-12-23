import type { CadDocument, CadFeature } from "@materialssystems/cad-core/domain/types";
import { featureParentId } from "@materialssystems/cad-core/domain/features";
import { gridByCode, materialById } from "./materials";

export const DEFAULT_COUNTRY = "DE";

/** Stored in `doc.materials[featureId]`, next to any fields other hosts keep. */
export type Assignment = {
  indexMaterialId: string;
  /** Country code whose electricity mix applies. */
  country: string;
  /** Overrides the country when set. */
  gco2ePerKwh?: number;
  /** How the part is shaped. Adds that step to the footprint when set. */
  process?: string;
};

function read(doc: CadDocument, featureId: string): Assignment | null {
  const raw = doc.materials?.[featureId];
  if (typeof raw !== "object" || raw === null) return null;
  const { indexMaterialId, country, gco2ePerKwh, process } = raw as Record<string, unknown>;
  if (typeof indexMaterialId !== "string") return null;
  const material = materialById(indexMaterialId);
  if (!material) return null;
  const custom =
    typeof gco2ePerKwh === "number" && Number.isFinite(gco2ePerKwh) && gco2ePerKwh >= 0;
  return {
    indexMaterialId,
    country:
      typeof country === "string" && gridByCode(country) ? country : DEFAULT_COUNTRY,
    ...(custom ? { gco2ePerKwh } : {}),
    // A process the material cannot use is dropped, for example after a swap.
    ...(typeof process === "string" && material.processes.includes(process)
      ? { process }
      : {}),
  };
}

/**
 * Material of a body. A body's id changes when a fillet, shell or similar is
 * added, so this walks back through the features it was made from.
 */
export function assignmentOf(doc: CadDocument, bodyId: string): Assignment | null {
  const seen = new Set<string>();
  let id: string | null = bodyId;
  while (id && !seen.has(id)) {
    const found = read(doc, id);
    if (found) return found;
    if (hasClearedMarker(doc, id)) return null;
    seen.add(id);
    const feature: CadFeature | undefined = doc.features?.[id];
    id = feature ? featureParentId(feature, doc.featureOrder ?? []) : null;
  }
  return null;
}

function hasClearedMarker(doc: CadDocument, id: string): boolean {
  const raw = doc.materials?.[id];
  return (
    typeof raw === "object" &&
    raw !== null &&
    (raw as Record<string, unknown>).indexMaterialId === null
  );
}

export function withAssignment(
  doc: CadDocument,
  bodyId: string,
  next: Assignment | null,
): CadDocument {
  const raw = doc.materials?.[bodyId];
  const kept: Record<string, unknown> =
    typeof raw === "object" && raw !== null ? { ...raw } : {};
  delete kept.country;
  delete kept.gco2ePerKwh;
  delete kept.process;
  // null stops a cleared body from inheriting its parent's material again.
  const entry = next ? { ...kept, ...next } : { ...kept, indexMaterialId: null };
  return { ...doc, materials: { ...doc.materials, [bodyId]: entry } };
}

export function intensityOf(a: Assignment): number {
  return a.gco2ePerKwh ?? gridByCode(a.country)!.gco2ePerKwh;
}
