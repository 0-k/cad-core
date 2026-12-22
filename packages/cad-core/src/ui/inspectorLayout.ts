import type { EntityField } from "../domain/entityEdit";

/** Consecutive inspector fields that read as a natural 2-up pair. */
const NAMED_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ["width", "height"],
  ["length", "slot"],
  ["radius", "diameter"],
  ["startAngle", "endAngle"],
  ["length", "offset"],
];

function xyPair(a: EntityField, b: EntityField): boolean {
  const ax = /^(.*)[Xx]$/.exec(a.id);
  const by = /^(.*)[Yy]$/.exec(b.id);
  return !!ax && !!by && ax[1] === by[1];
}

function namedPair(a: EntityField, b: EntityField): boolean {
  return NAMED_PAIRS.some(([left, right]) => a.id === left && b.id === right);
}

/**
 * Group sketch-entity inspector fields into singles or X/Y · W/H pairs
 * without dropping or renaming any field.
 */
export function groupGeomFields(fields: EntityField[]): EntityField[][] {
  const out: EntityField[][] = [];
  for (let i = 0; i < fields.length; i++) {
    const a = fields[i]!;
    const b = fields[i + 1];
    if (b && (xyPair(a, b) || namedPair(a, b))) {
      out.push([a, b]);
      i += 1;
    } else {
      out.push([a]);
    }
  }
  return out;
}
