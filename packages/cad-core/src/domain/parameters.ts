import { evaluateExpression } from "./expr";
import { newId } from "./ids";
import type { CadDocument, CadParameter } from "./types";

/** Create a document parameter (length in mm by convention). */
export function createParameter(
  name: string,
  value: number,
  expression?: string,
): CadParameter {
  const safe = name.trim().replace(/\s+/g, "_") || "param";
  return {
    id: newId("param"),
    name: safe,
    value: Number.isFinite(value) ? value : 0,
    expression: expression?.trim() || undefined,
  };
}

export function listParameters(doc: CadDocument): CadParameter[] {
  return [...(doc.parameters ?? [])];
}

export function getParameter(
  doc: CadDocument,
  id: string | undefined,
): CadParameter | undefined {
  if (!id) return undefined;
  return doc.parameters?.find((p) => p.id === id);
}

/** Name → value map for expression evaluation (literal values only). */
export function parameterScope(doc: CadDocument): Record<string, number> {
  const scope: Record<string, number> = {};
  for (const p of listParameters(doc)) {
    scope[p.name] = Number.isFinite(p.value) ? p.value : 0;
  }
  return scope;
}

/**
 * Resolve a numeric field that may be bound to a parameter.
 * If the parameter has an `expression`, evaluate it against other params
 * (using stored values — declaration order, no cyclic solve).
 */
export function resolveMm(
  doc: CadDocument,
  fallback: number,
  paramId?: string,
): number {
  const p = getParameter(doc, paramId);
  if (!p) return Number.isFinite(fallback) ? fallback : 0;
  if (p.expression?.trim()) {
    const scope = parameterScope(doc);
    // Avoid self-reference using other params' stored values
    delete scope[p.name];
    const r = evaluateExpression(p.expression, scope);
    if (r.ok) return r.value;
  }
  if (Number.isFinite(p.value)) return p.value;
  return Number.isFinite(fallback) ? fallback : 0;
}

/** Recompute all expression-backed parameter values (in list order). */
export function recomputeParameterExpressions(doc: CadDocument): CadDocument {
  const list = listParameters(doc);
  if (list.length === 0) return doc;
  const scope: Record<string, number> = {};
  const next = list.map((p) => {
    if (!p.expression?.trim()) {
      scope[p.name] = p.value;
      return p;
    }
    const r = evaluateExpression(p.expression, { ...scope });
    const value = r.ok ? r.value : p.value;
    scope[p.name] = value;
    return { ...p, value };
  });
  return { ...doc, version: 2, parameters: next };
}

export function upsertParameter(
  doc: CadDocument,
  param: CadParameter,
): CadDocument {
  const list = listParameters(doc);
  const i = list.findIndex((p) => p.id === param.id);
  const next =
    i >= 0
      ? list.map((p, idx) => (idx === i ? param : p))
      : [...list, param];
  return { ...doc, version: 2, parameters: next };
}

export function removeParameter(
  doc: CadDocument,
  id: string,
): CadDocument {
  return {
    ...doc,
    version: 2,
    parameters: listParameters(doc).filter((p) => p.id !== id),
  };
}

/** Stable fingerprint of all parameters for feature hashes. */
export function parametersHash(doc: CadDocument): string {
  return listParameters(doc)
    .map((p) => `${p.id}:${p.name}=${p.value}`)
    .join("|");
}
