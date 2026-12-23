import { useState } from "react";
import { useCadStore } from "@materialssystems/cad-core/store/cadStore";
import { featureLabel } from "@materialssystems/cad-core/domain/features";
import {
  assignmentOf,
  DEFAULT_COUNTRY,
  intensityOf,
  withAssignment,
  type Assignment,
} from "./assignment";
import {
  footprintPerKg,
  GRID,
  lowerFootprintSwaps,
  massKg,
  materialById,
  MATERIALS,
  shapingPerKg,
  type Basis,
  type Material,
} from "./materials";

const FAMILIES = [...new Set(MATERIALS.map((m) => m.family))];
const CUSTOM = "custom";
const FOOD_LABEL: Record<string, string> = {
  common: "common, with a compliant grade",
  limited: "limited",
  avoid: "avoid",
};
/** Property, label and unit, in the order shown. */
const FACTS = [
  ["youngs_modulus_gpa", "Stiffness", "GPa"],
  ["tensile_strength_mpa", "Strength", "MPa"],
  ["impact_izod_j_m", "Impact, notched Izod", "J/m"],
  ["max_service_temp_c", "Max temperature", "°C"],
] as const;

function formatMass(kg: number): string {
  return kg < 1 ? `${(kg * 1000).toPrecision(3)} g` : `${kg.toFixed(2)} kg`;
}

function formatCo2(kg: number): string {
  return `${kg < 1 ? `${(kg * 1000).toPrecision(3)} g` : `${kg.toFixed(2)} kg`} CO₂e`;
}

function percent(ratio: number): string {
  const change = Math.round((ratio - 1) * 100);
  return `${change > 0 ? "+" : change < 0 ? "−" : "±"}${Math.abs(change)}%`;
}

export function MaterialsPanel() {
  const doc = useCadStore((s) => s.doc);
  const commit = useCadStore((s) => s.commit);
  const bodies = useCadStore((s) => s.bodyMassById);
  const activeFeatureId = useCadStore((s) => s.activeFeatureId);
  const setActiveFeatureId = useCadStore((s) => s.setActiveFeatureId);
  const [basis, setBasis] = useState<Basis>("volume");
  const [sameProcess, setSameProcess] = useState(true);
  const [outdoor, setOutdoor] = useState(false);
  const [food, setFood] = useState(false);
  const [lastCountry, setLastCountry] = useState(DEFAULT_COUNTRY);

  const ids = Object.keys(bodies);
  if (ids.length === 0) {
    return (
      <div className="materials-panel">
        <p className="muted">
          No solid bodies yet. Extrude a sketch, then give it a material here.
        </p>
      </div>
    );
  }

  const bodyId =
    activeFeatureId && bodies[activeFeatureId] ? activeFeatureId : ids[0]!;
  const volumeMm3 = bodies[bodyId]!.volumeMm3;
  const assignment = assignmentOf(doc, bodyId);
  const material = materialById(assignment?.indexMaterialId);
  const save = (next: Assignment | null) =>
    commit(withAssignment(doc, bodyId, next));

  let totalMass = 0;
  let totalCo2 = 0;
  let assigned = 0;
  for (const id of ids) {
    const a = assignmentOf(doc, id);
    const m = materialById(a?.indexMaterialId);
    if (!a || !m) continue;
    const mass = massKg(m, bodies[id]!.volumeMm3);
    assigned += 1;
    totalMass += mass;
    const grid = intensityOf(a);
    totalCo2 += mass * (footprintPerKg(m, grid) + shapingPerKg(m, a.process, grid));
  }

  return (
    <div className="materials-panel">
      <label className="field">
        <span>Body</span>
        <select value={bodyId} onChange={(e) => setActiveFeatureId(e.target.value)}>
          {ids.map((id) => {
            const feature = doc.features?.[id];
            return (
              <option key={id} value={id}>
                {feature ? featureLabel(feature) : id}
              </option>
            );
          })}
        </select>
      </label>
      <label className="field">
        <span>Material</span>
        <select
          value={material?.id ?? ""}
          onChange={(e) =>
            save(
              e.target.value
                ? {
                    ...(assignment ?? { country: lastCountry }),
                    indexMaterialId: e.target.value,
                  }
                : null,
            )
          }
        >
          <option value="">None</option>
          {FAMILIES.map((family) => (
            <optgroup key={family} label={family}>
              {MATERIALS.filter((m) => m.family === family).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      {assignment && material ? (
        <AssignedBody
          assignment={assignment}
          volumeMm3={volumeMm3}
          basis={basis}
          setBasis={setBasis}
          sameProcess={sameProcess}
          setSameProcess={setSameProcess}
          outdoor={outdoor}
          setOutdoor={setOutdoor}
          food={food}
          setFood={setFood}
          onChange={(next) => {
            setLastCountry(next.country);
            save(next);
          }}
        />
      ) : null}

      {assigned > 0 && ids.length > 1 ? (
        <p className="materials-total">
          <strong>All bodies:</strong> {formatMass(totalMass)}, {formatCo2(totalCo2)}
          {assigned < ids.length
            ? ` (${ids.length - assigned} without a material)`
            : ""}
        </p>
      ) : null}
      <p className="muted">
        Screening values, cradle to gate. Not an LCA. Check strength and
        supplier data before you switch. Food contact is a guide, not an approval.
      </p>
    </div>
  );
}

function AssignedBody({
  assignment,
  volumeMm3,
  basis,
  setBasis,
  sameProcess,
  setSameProcess,
  outdoor,
  setOutdoor,
  food,
  setFood,
  onChange,
}: {
  assignment: Assignment;
  volumeMm3: number;
  basis: Basis;
  setBasis: (basis: Basis) => void;
  sameProcess: boolean;
  setSameProcess: (on: boolean) => void;
  outdoor: boolean;
  setOutdoor: (on: boolean) => void;
  food: boolean;
  setFood: (on: boolean) => void;
  onChange: (next: Assignment) => void;
}) {
  const material = materialById(assignment.indexMaterialId)!;
  const grid = intensityOf(assignment);
  const mass = massKg(material, volumeMm3);
  const isCustom = assignment.gco2ePerKwh !== undefined;
  const swaps = lowerFootprintSwaps(material, grid, {
    basis,
    sameProcess,
    outdoor,
    food,
  });
  const shaping = assignment.process ? material.shaping[assignment.process] : undefined;
  const shapingCo2 = mass * shapingPerKg(material, assignment.process, grid);
  const { gco2ePerKwh: _custom, ...withoutCustom } = assignment;

  return (
    <>
      <label className="field">
        <span>Made in</span>
        <select
          value={isCustom ? CUSTOM : assignment.country}
          onChange={(e) => {
            onChange(
              e.target.value === CUSTOM
                ? { ...assignment, gco2ePerKwh: Math.round(grid) }
                : { ...withoutCustom, country: e.target.value },
            );
          }}
        >
          {GRID.map((g) => (
            <option key={g.code} value={g.code}>
              {g.country} ({Math.round(g.gco2ePerKwh)} g/kWh)
            </option>
          ))}
          <option value={CUSTOM}>Custom electricity mix</option>
        </select>
      </label>
      {isCustom ? (
        <label className="field">
          <span>g CO₂e/kWh</span>
          <input
            type="number"
            min={0}
            defaultValue={assignment.gco2ePerKwh}
            onBlur={(e) => {
              const value = e.target.valueAsNumber;
              if (Number.isFinite(value) && value >= 0) {
                if (value !== assignment.gco2ePerKwh) {
                  onChange({ ...assignment, gco2ePerKwh: value });
                }
              } else {
                e.target.value = String(assignment.gco2ePerKwh);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
        </label>
      ) : null}

      <label className="field">
        <span>Shaped by</span>
        <select
          value={assignment.process ?? ""}
          onChange={(e) => {
            const { process: _old, ...rest } = assignment;
            onChange(e.target.value ? { ...rest, process: e.target.value } : rest);
          }}
        >
          <option value="">Not counted</option>
          {material.processes.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </label>

      <dl className="materials-figures">
        <div>
          <dt>Mass</dt>
          <dd>{formatMass(mass)}</dd>
        </div>
        <div>
          <dt>Footprint</dt>
          <dd>{formatCo2(mass * footprintPerKg(material, grid) + shapingCo2)}</dd>
        </div>
        {shaping ? (
          <div title={shaping.note}>
            <dt>of which shaping</dt>
            <dd>
              {shaping.quality === "included"
                ? "included"
                : `${formatCo2(shapingCo2)}${shaping.quality === "estimate" ? " (estimate)" : ""}`}
            </dd>
          </div>
        ) : null}
        <div>
          <dt>Electricity in the material</dt>
          <dd>
            {(mass * material.energy.electricityKwhPerKg).toPrecision(2)} kWh
          </dd>
        </div>
      </dl>
      <p className="muted" title={material.energy.note}>
        {material.energy.quality === "derived"
          ? "Energy data: based on a published source"
          : "Energy data: rough estimate"}
      </p>
      <MaterialFacts material={material} />

      <h4>Similar, with a lower footprint</h4>
      <label className="field">
        <span>Compare at</span>
        <select value={basis} onChange={(e) => setBasis(e.target.value as Basis)}>
          <option value="volume">Same shape</option>
          <option value="panel">Same stiffness, panel</option>
          <option value="beam">Same stiffness, beam</option>
          <option value="tie">Same stiffness, tie</option>
        </select>
      </label>
      <label className="materials-check">
        <input
          type="checkbox"
          checked={sameProcess}
          onChange={(e) => setSameProcess(e.target.checked)}
        />
        Can be made the same way
      </label>
      <label className="materials-check">
        <input
          type="checkbox"
          checked={outdoor}
          onChange={(e) => setOutdoor(e.target.checked)}
        />
        Good UV resistance
      </label>
      <label className="materials-check">
        <input
          type="checkbox"
          checked={food}
          onChange={(e) => setFood(e.target.checked)}
        />
        Commonly used with food
      </label>
      {swaps.length === 0 ? (
        <p className="muted">No close match with a lower footprint.</p>
      ) : (
        <ul className="materials-swaps">
          {swaps.map((s) => (
            <li key={s.material.id}>
              <div>
                <strong>{s.material.name}</strong>
                <span className="muted">
                  CO₂e {percent(s.footprintRatio)}, mass {percent(s.massRatio)}
                </span>
                <span className="muted">
                  {Math.round(100 / (1 + s.distance))}% similar
                </span>
              </div>
              <button
                type="button"
                aria-label={`Use ${s.material.name}`}
                onClick={() =>
                  onChange({ ...assignment, indexMaterialId: s.material.id })
                }
              >
                Use
              </button>
            </li>
          ))}
        </ul>
      )}
      {assignment.process && swaps.length > 0 ? (
        <p className="muted">These changes leave out shaping.</p>
      ) : null}
      {basis !== "volume" && swaps.length > 0 ? (
        <p className="muted">
          Changes assume the part is resized for equal stiffness. “Use” changes
          the material only, not the geometry.
        </p>
      ) : null}
    </>
  );
}

function SourceLink({ material, field }: { material: Material; field: string }) {
  const source = material.sources[field];
  if (!source || source.urls.length === 0) {
    return <span className="muted">estimate</span>;
  }
  return (
    <a href={source.urls[0]} target="_blank" rel="noreferrer" title={source.note}>
      source
    </a>
  );
}

function MaterialFacts({ material }: { material: Material }) {
  return (
    <details>
      <summary>Properties and sources</summary>
      <dl className="materials-facts">
        {FACTS.map(([field, label, unit]) => {
          const range = material.properties[field];
          return range ? (
            <div key={field}>
              <dt>{label}</dt>
              <dd>
                {range[0] === range[1] ? range[0] : `${range[0]}–${range[1]}`} {unit}
              </dd>
              <SourceLink material={material} field={field} />
            </div>
          ) : null;
        })}
        <div>
          <dt>UV resistance</dt>
          <dd>{material.uvResistance}</dd>
          <SourceLink material={material} field="uv_resistance" />
        </div>
        <div title={material.foodRule}>
          <dt>Food contact</dt>
          <dd>{FOOD_LABEL[material.foodContact] ?? material.foodContact}</dd>
          <SourceLink material={material} field="food_contact" />
        </div>
      </dl>
      <p className="muted">{material.foodRule}</p>
    </details>
  );
}
