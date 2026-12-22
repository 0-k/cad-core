# HANDOFF

## Dense sketch / body parameter inspector (this PR)

### Goal

Make the inspector (and 3D body feature-parameter editor) much denser, like
a SolidWorks / Fusion / Plasticity property manager: compact rows, paired
X/Y · W/H grids, smaller labels and numeric inputs. Keep every existing
editable field, units, validation, theme tokens, and Enter / blur / Escape
behavior. cad-core only; host-neutral. Review-only PR; do not merge or
publish.

### Done so far

- Inspector fields are single-line label+control rows (`inspector-field`)
  instead of stacked label-above-input cards.
- Sketch geometry fields group into two-up grids: W/H, X/Y, start/end XY,
  radius/diameter, start/end angles, polyline/spline vertex XY. Unpaired
  values (length, bulge, …) stay full width.
- Body / face / sketch inspect cards: compact header, volume+area pair,
  four-up sketch stats (Ent / Closed / Dim / Con), smaller color swatch.
- Stroke row is Line style · Thickness · Color on one line.
- Document name+unit, sheet size+orientation, and title-block toggles share
  rows. Title-block fields use a 2-column grid.
- 3D feature params (`.field`) are the same compact label+input row. Natural
  pairs (array X/Y, hole U/V, pattern counts/spacing, edge-move ΔX/ΔY/ΔZ)
  sit in `param-pair` / `param-triple` grids. Inputs use `--panel` / `--ink`
  / `--line` tokens.
- Keyboard on `DimInput` is unchanged: Enter / blur commit, Escape cancel.
- Tests: `inspectorLayout.test.ts`, `Inspector.test.tsx` (pairing + Enter /
  Escape + sketch stats / body pair).

### Files that matter

- `packages/cad-core/src/ui/Inspector.tsx`
- `packages/cad-core/src/ui/inspectorLayout.ts`
- `packages/cad-core/src/ui/inspectorLayout.test.ts`
- `packages/cad-core/src/ui/Inspector.test.tsx`
- `packages/cad-core/src/ui/SheetControls.tsx`
- `packages/cad-core/src/ui/FeaturePanel.tsx` (feature param grids)
- `packages/cad-core/src/components/ui/panel.tsx` (`PanelField`)
- `packages/cad-core/src/index.css`

### Next 2 steps

1. Click a rectangle, a circle, and an extrude body: confirm W/H · X/Y and
   volume/area sit on one row each, and typing a width still commits on
   Enter and reverts on Escape.
2. Optional: driven-dimension overlay and 3D-viewport sketch-handle parity
   (still open from the previous inspector-edit PR).

### Open questions

- Should typing a line length keep the start point (current) or the
  midpoint?
- Compact labels use short text (Box, Area, Ent) with the full name on
  `title`; worth a locale pass?
