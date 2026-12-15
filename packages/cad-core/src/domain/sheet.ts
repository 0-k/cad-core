import {
  DIN6771_H_MM,
  DIN6771_W_MM,
  normalizeTitleBlock,
} from "./titleBlock";
import type {
  SheetOrientation,
  SheetSettings,
  SheetSize,
  TitleBlock,
} from "./types";
import { SHEET_SIZE_MM } from "./types";

/** Portrait catalog size, or swapped for landscape. */
export function sheetExtentMm(
  size: SheetSize,
  orientation: SheetOrientation = "portrait",
): {
  width: number;
  height: number;
} {
  const base = SHEET_SIZE_MM[size];
  if (orientation === "landscape") {
    return { width: base.height, height: base.width };
  }
  return { width: base.width, height: base.height };
}

/**
 * Bottom-right DIN 6771-1 title block in sheet coords
 * (origin bottom-left of sheet, +Y up). Fixed 180×27 mm.
 */
export function titleBlockRect(
  size: SheetSize,
  orientation: SheetOrientation = "portrait",
): {
  x: number;
  y: number;
  w: number;
  h: number;
} {
  const { width } = sheetExtentMm(size, orientation);
  const margin = 10;
  const w = DIN6771_W_MM;
  const h = DIN6771_H_MM;
  return {
    x: Math.max(margin, width - w - margin),
    y: margin,
    w,
    h,
  };
}

export function patchSheet(
  sheet: SheetSettings,
  patch: Partial<SheetSettings> & { titleBlock?: Partial<TitleBlock> },
): SheetSettings {
  const nextBlock = patch.titleBlock
    ? normalizeTitleBlock({ ...sheet.titleBlock, ...patch.titleBlock })
    : normalizeTitleBlock(sheet.titleBlock);
  return {
    ...sheet,
    orientation: sheet.orientation ?? "portrait",
    ...patch,
    titleBlock: nextBlock,
  };
}
