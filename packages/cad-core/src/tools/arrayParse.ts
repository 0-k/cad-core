/** Parse `cols rows` (also `4x3`, `4,3`, `4×3`). Product must be ≥ 2. */
export function parseColsRows(
  raw: string,
): { cols: number; rows: number } | null {
  const parts = raw
    .trim()
    .split(/[\s,x×*]+/i)
    .filter(Boolean);
  if (parts.length < 2) return null;
  const cols = Math.floor(Number(parts[0]));
  const rows = Math.floor(Number(parts[1]));
  if (!Number.isFinite(cols) || !Number.isFinite(rows)) return null;
  if (cols < 1 || rows < 1) return null;
  if (cols * rows < 2) return null;
  return { cols, rows };
}
