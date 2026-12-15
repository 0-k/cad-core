import { DEFAULT_TITLE_BLOCK, type TitleBlock } from "./types";

/** DIN 6771-1 Schriftfeld outer size (mm). */
export const DIN6771_W_MM = 180;
export const DIN6771_H_MM = 27;

/** Normalize partial / legacy title-block data to the current field set. */
export function normalizeTitleBlock(
  raw: Partial<TitleBlock> | undefined | null,
): TitleBlock {
  const d = DEFAULT_TITLE_BLOCK();
  if (!raw) return d;
  const surface = raw.surface || raw.material || d.surface;
  const bearb = raw.bearb || raw.drawnBy || d.bearb;
  const bearbDate = raw.bearbDate || raw.date || d.bearbDate;
  return {
    ...d,
    ...raw,
    surface,
    bearb,
    bearbDate,
    material: raw.material ?? surface,
    drawnBy: raw.drawnBy ?? bearb,
    date: raw.date ?? bearbDate,
  };
}
