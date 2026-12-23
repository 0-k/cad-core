/**
 * Material matching and footprints. A port of the Python `material_index`
 * package; `test/reference-cases.json` checks that both give the same results.
 */
import raw from "./data/materials.json";

export type PropertyName =
  | "density_kg_m3"
  | "youngs_modulus_gpa"
  | "tensile_strength_mpa"
  | "max_service_temp_c"
  | "elongation_pct"
  | "impact_izod_j_m"
  | "price_eur_kg";

/** Worst to best. "unaffected": sunlight does not degrade the material. */
const UV_RATINGS = ["poor", "fair", "good", "excellent", "unaffected"];

export type Shaping = {
  electricityKwhPerKg: number;
  fixedKgco2ePerKg: number;
  quality: string;
  source: string;
  note: string;
};

export type ValueSource = {
  /** "published", "checked" against a source, or "estimate". */
  basis: string;
  urls: string[];
  note: string;
};

export type Basis = "volume" | "tie" | "beam" | "panel";

export type Material = {
  id: string;
  name: string;
  family: string;
  origin: string;
  endOfLife: string;
  processes: string[];
  transparent: boolean;
  uvResistance: string;
  /** "common", "limited" or "avoid". Never an approval. */
  foodContact: string;
  foodRule: string;
  /** Energy to shape 1 kg into a part, by process. */
  shaping: Partial<Record<string, Shaping>>;
  /** Where each value comes from, by property name. */
  sources: Partial<Record<string, ValueSource>>;
  /** [low, high]. A property that is not known is left out. */
  properties: Partial<Record<PropertyName, number[]>>;
  energy: {
    electricityKwhPerKg: number;
    fossilFuelMjPerKg: number;
    biomassFuelMjPerKg: number;
    feedstockMjPerKg: number;
    /** CO2e that does not change with the electricity mix. */
    fixedKgco2ePerKg: number;
    quality: string;
    source: string;
    note: string;
  };
};

export type Grid = {
  code: string;
  country: string;
  gco2ePerKwh: number;
  year: number;
};

export type Match = {
  material: Material;
  distance: number;
  massRatio: number;
  footprintRatio: number;
};

type Settings = {
  stepRatio: Record<PropertyName, number>;
  weights: Record<PropertyName, number>;
  minSharedProperties: number;
  maxDistance: number;
  stiffnessExponent: Record<Exclude<Basis, "volume">, number>;
};

const data = raw as unknown as { settings: Settings; materials: Material[]; grid: Grid[] };

export const MATERIALS: readonly Material[] = data.materials;
export const GRID: readonly Grid[] = data.grid;
const { settings } = data;
const PROPERTY_NAMES = Object.keys(settings.weights) as PropertyName[];

export function materialById(id: string | undefined): Material | undefined {
  return MATERIALS.find((m) => m.id === id);
}

export function gridByCode(code: string | undefined): Grid | undefined {
  return GRID.find((g) => g.code === code);
}

/** Geometric mean of the range, because properties span orders of magnitude. */
export function typical(m: Material, name: PropertyName): number | undefined {
  const range = m.properties[name];
  return range && Math.sqrt(range[0]! * range[1]!);
}

export function footprintPerKg(m: Material, gco2ePerKwh: number): number {
  return (
    m.energy.fixedKgco2ePerKg +
    (m.energy.electricityKwhPerKg * gco2ePerKwh) / 1000
  );
}

/** CO2e to shape 1 kg into a part, or 0 without a known process. */
export function shapingPerKg(
  m: Material,
  process: string | undefined,
  gco2ePerKwh: number,
): number {
  const s = process === undefined ? undefined : m.shaping[process];
  if (!s) return 0;
  return s.fixedKgco2ePerKg + (s.electricityKwhPerKg * gco2ePerKwh) / 1000;
}

export function survivesOutdoors(m: Material): boolean {
  return UV_RATINGS.indexOf(m.uvResistance) >= UV_RATINGS.indexOf("good");
}

export function massKg(m: Material, volumeMm3: number): number {
  return (typical(m, "density_kg_m3") ?? 0) * volumeMm3 * 1e-9;
}

/** Weighted RMS of log-ratio steps, or null when too little is comparable. */
export function distance(a: Material, b: Material): number | null {
  let total = 0;
  let square = 0;
  let shared = 0;
  for (const name of PROPERTY_NAMES) {
    const x = typical(a, name);
    const y = typical(b, name);
    if (x === undefined || y === undefined) continue;
    const weight = settings.weights[name];
    const steps = Math.log(x / y) / Math.log(settings.stepRatio[name]);
    total += weight;
    square += weight * steps * steps;
    shared += 1;
  }
  if (shared < settings.minSharedProperties) return null;
  return Math.sqrt(square / total);
}

/** Mass of the part in `to` relative to `from`, or null without a modulus. */
export function massRatio(
  from: Material,
  to: Material,
  basis: Basis,
): number | null {
  const ratio =
    typical(to, "density_kg_m3")! / typical(from, "density_kg_m3")!;
  if (basis === "volume") return ratio;
  const eFrom = typical(from, "youngs_modulus_gpa");
  const eTo = typical(to, "youngs_modulus_gpa");
  if (eFrom === undefined || eTo === undefined) return null;
  return ratio * (eFrom / eTo) ** settings.stiffnessExponent[basis];
}

export function lowerFootprintSwaps(
  current: Material,
  gco2ePerKwh: number,
  opts: { basis?: Basis; sameProcess?: boolean; outdoor?: boolean; food?: boolean; limit?: number } = {},
): Match[] {
  const { basis = "volume", sameProcess = false, outdoor = false, food = false, limit = 5 } = opts;
  const base = footprintPerKg(current, gco2ePerKwh);
  const matches: Match[] = [];
  for (const other of MATERIALS) {
    if (other.id === current.id) continue;
    if (outdoor && !survivesOutdoors(other)) continue;
    if (food && other.foodContact !== "common") continue;
    if (
      sameProcess &&
      !other.processes.some((p) => current.processes.includes(p))
    ) {
      continue;
    }
    const d = distance(current, other);
    const mass = massRatio(current, other, basis);
    if (d === null || d > settings.maxDistance || mass === null) continue;
    const footprintRatio = (mass * footprintPerKg(other, gco2ePerKwh)) / base;
    if (footprintRatio >= 1) continue;
    matches.push({ material: other, distance: d, massRatio: mass, footprintRatio });
  }
  matches.sort(
    (a, b) =>
      a.distance - b.distance || (a.material.id < b.material.id ? -1 : 1),
  );
  return matches.slice(0, limit);
}
