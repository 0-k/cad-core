import type { BrepCacheEntry, CadDocument, CadFeature } from "./types";
import { BREP_CACHE_MAX_CHARS, BREP_CACHE_MAX_ENTRIES } from "./types";
import { isSolidFeature, listFeatures } from "./features";

function entryChars(e: BrepCacheEntry): number {
  return e.brep.length + e.hash.length;
}

/**
 * Keep only active solid-feature entries, then enforce max entries / char budget.
 * Prefer retaining features later in `featureOrder` (newer rebuilds).
 */
export function pruneBrepCache(
  doc: CadDocument,
  cache: Record<string, BrepCacheEntry>,
): Record<string, BrepCacheEntry> {
  const keepIds = new Set(
    listFeatures(doc)
      .filter((f) => isSolidFeature(f) && !f.suppressed)
      .map((f) => f.id),
  );

  const next: Record<string, BrepCacheEntry> = {};
  for (const [id, entry] of Object.entries(cache)) {
    if (!keepIds.has(id)) continue;
    const f = doc.features?.[id] as CadFeature | undefined;
    if (!f || !isSolidFeature(f)) continue;
    next[id] = entry;
  }

  const order = (doc.featureOrder ?? []).filter((id) => next[id]);
  // Drop oldest first when over entry cap
  while (order.length > BREP_CACHE_MAX_ENTRIES) {
    const drop = order.shift()!;
    delete next[drop];
  }

  let total = Object.values(next).reduce((s, e) => s + entryChars(e), 0);
  while (total > BREP_CACHE_MAX_CHARS && order.length > 0) {
    const drop = order.shift()!;
    const e = next[drop];
    if (e) total -= entryChars(e);
    delete next[drop];
  }

  return next;
}

export function brepCacheStats(
  cache: Record<string, BrepCacheEntry>,
): { entries: number; chars: number } {
  const entries = Object.keys(cache).length;
  const chars = Object.values(cache).reduce((s, e) => s + entryChars(e), 0);
  return { entries, chars };
}

/** True when both caches have the same feature ids and hashes (brep payload ignored). */
export function brepCachesEqual(
  a: Record<string, BrepCacheEntry> | undefined,
  b: Record<string, BrepCacheEntry> | undefined,
): boolean {
  const left = a ?? {};
  const right = b ?? {};
  const lk = Object.keys(left);
  const rk = Object.keys(right);
  if (lk.length !== rk.length) return false;
  for (const id of rk) {
    if (left[id]?.hash !== right[id]?.hash) return false;
  }
  return true;
}
