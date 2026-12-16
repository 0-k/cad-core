/** Group-code / value pair from an ASCII DXF stream. */
export type DxfPair = { code: number; value: string };

const BINARY_SENTINEL = "AutoCAD Binary DXF";

/** True when the payload is (or looks like) binary DXF, not ASCII. */
export function isBinaryDxf(raw: string): boolean {
  if (raw.includes("\0")) return true;
  const head = raw.slice(0, 22);
  return head.startsWith(BINARY_SENTINEL);
}

/**
 * Split ASCII DXF into code/value pairs.
 * Group codes may be padded; values keep interior spaces.
 */
export function parseDxfPairs(raw: string): DxfPair[] {
  const text = raw
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  const lines = text.split("\n");
  const pairs: DxfPair[] = [];
  let i = 0;
  while (i < lines.length) {
    const codeLine = lines[i]!;
    if (codeLine.trim() === "" && i === lines.length - 1) break;
    const code = Number.parseInt(codeLine.trim(), 10);
    if (!Number.isFinite(code)) {
      i += 1;
      continue;
    }
    const value = i + 1 < lines.length ? lines[i + 1]! : "";
    pairs.push({ code, value });
    i += 2;
  }
  return pairs;
}

export function pairNum(value: string): number {
  const n = Number.parseFloat(value.trim());
  return Number.isFinite(n) ? n : 0;
}

export function pairInt(value: string): number {
  const n = Number.parseInt(value.trim(), 10);
  return Number.isFinite(n) ? n : 0;
}

export function pairStr(value: string): string {
  return value.replace(/\s+$/, "");
}

/** Pairs inside `0 SECTION / 2 name` … `0 ENDSEC`. */
export function sectionPairs(pairs: DxfPair[], name: string): DxfPair[] {
  const want = name.toUpperCase();
  const out: DxfPair[] = [];
  let inSection = false;
  for (let i = 0; i < pairs.length; i++) {
    const p = pairs[i]!;
    if (
      !inSection &&
      p.code === 0 &&
      p.value.trim().toUpperCase() === "SECTION"
    ) {
      const next = pairs[i + 1];
      if (next && next.code === 2 && next.value.trim().toUpperCase() === want) {
        inSection = true;
        i += 1;
        continue;
      }
    }
    if (inSection) {
      if (p.code === 0 && p.value.trim().toUpperCase() === "ENDSEC") break;
      out.push(p);
    }
  }
  return out;
}

/** Split a pair list on group 0 into records (type + following groups). */
export function splitRecords(pairs: DxfPair[]): DxfPair[][] {
  const records: DxfPair[][] = [];
  let current: DxfPair[] | null = null;
  for (const p of pairs) {
    if (p.code === 0) {
      if (current) records.push(current);
      current = [p];
    } else if (current) {
      current.push(p);
    }
  }
  if (current) records.push(current);
  return records;
}

export function recordType(record: DxfPair[]): string {
  const first = record[0];
  if (!first || first.code !== 0) return "";
  return first.value.trim().toUpperCase();
}

export function firstValue(record: DxfPair[], code: number): string | undefined {
  for (const p of record) {
    if (p.code === code) return p.value;
  }
  return undefined;
}

export function allValues(record: DxfPair[], code: number): string[] {
  return record.filter((p) => p.code === code).map((p) => p.value);
}

/** Collect 10/20/30 points in order of appearance of 10. */
export function xyPoints(
  record: DxfPair[],
  xCode = 10,
  yCode = 20,
): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  let pendingX: number | null = null;
  for (const p of record) {
    if (p.code === xCode) {
      if (pendingX != null) pts.push({ x: pendingX, y: 0 });
      pendingX = pairNum(p.value);
    } else if (p.code === yCode && pendingX != null) {
      pts.push({ x: pendingX, y: pairNum(p.value) });
      pendingX = null;
    }
  }
  if (pendingX != null) pts.push({ x: pendingX, y: 0 });
  return pts;
}

/**
 * Group POLYLINE + VERTEX* + SEQEND into one record list each.
 * Other entity types stay as single records.
 */
export function groupPolylines(records: DxfPair[][]): DxfPair[][] {
  const out: DxfPair[][] = [];
  for (let i = 0; i < records.length; i++) {
    const rec = records[i]!;
    const t = recordType(rec);
    if (t !== "POLYLINE") {
      out.push(rec);
      continue;
    }
    const grouped = [...rec];
    i += 1;
    while (i < records.length) {
      const next = records[i]!;
      const nt = recordType(next);
      grouped.push(...next);
      if (nt === "SEQEND") break;
      i += 1;
    }
    out.push(grouped);
  }
  return out;
}

/** HEADER variable map: `$INSUNITS` → following pair, etc. */
export function headerVars(pairs: DxfPair[]): Map<string, DxfPair> {
  const map = new Map<string, DxfPair>();
  for (let i = 0; i < pairs.length; i++) {
    const p = pairs[i]!;
    if (p.code === 9) {
      const name = p.value.trim().toUpperCase();
      const next = pairs[i + 1];
      if (next && next.code !== 9 && next.code !== 0) {
        map.set(name, next);
      }
    }
  }
  return map;
}
