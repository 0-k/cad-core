# HANDOFF

## Integration of today's 7 feature branches (this PR)

### Goal

Integrate all 7 feature branches from 2026-12-22 onto `main` in one
branch, preserving every feature and resolving overlapping UI (header,
toolbar, inspector, i18n) so they work together.

### Branches

1. SolidWorks-style 2D snapping
2. 3D Shell-out
3. Inline 2D/3D measurements
4. Help / Feature Tree & Icons
5. Click-only tool menus, labels, display mode, language dropdown
6. Unified Layers & Actions + sketch-on-face
7. Dense sketch/body parameter inspector

---

## SolidWorks-style 2D snapping and inference guides

### Goal

Upgrade 2D snapping in `packages/cad-core` so sketch tools feel like
SolidWorks: complete point/geometry snaps, collinear and H/V alignment
inference, dual-guide intersections, and thin dashed guide lines plus
snap glyphs/labels in the 2D canvas. Keep cad-core host-neutral. Review-only
PR; do not merge or publish.

### Done so far

- Extended `SnapKind` / `SnapResult` with `quadrant`, `intersection`,
  `collinear`, `alignment`, and optional `guides?: SnapGuide[]`.
- `snapPoint` now covers endpoint (line/rect/polyline/arc/spline/dimension),
  midpoint (including arc), center (circle/ellipse/arc **and** rect/pill),
  quadrant (circle/ellipse/arc-on-sweep), true intersections (seg–seg,
  seg–circle/arc, circle/arc–circle/arc), collinear/extension inference,
  H/V alignment (including `opts.from`), and dual-guide intersections.
  Exact geometry snaps still beat inference / nearest / grid. `ignoreIds`
  skips the whole object-snap set. Perpendicular snaps emit a guide from
  `from` to the foot.
- `CadCanvas` draws each guide as a 1px dashed line (`setLineDash([4, 4])`)
  with a small source marker, plus compact glyphs and labels (`END`, `MID`,
  `CEN`, `QUA`, `INT`, `COL`, `ALN`, `PER`, `NEA`, `GRID`).
- All existing 2D tools / handle drags that already call `snapPoint` pick
  this up with no call-site changes.
- Tests: `packages/cad-core/src/viewport/snap.test.ts`.

### Files that matter

- `packages/cad-core/src/domain/types.ts` — `SnapKind`, `SnapGuide`, `SnapResult`
- `packages/cad-core/src/viewport/snap.ts` — snap math + `snapKindLabel`
- `packages/cad-core/src/viewport/snap.test.ts`
- `packages/cad-core/src/viewport/CadCanvas.tsx` — dashed guides + glyphs/labels
- `HANDOFF.md`

### Next 2 steps

1. Click through 2D draw + handle-drag: confirm dashed H/V/collinear guides
   appear, dual guides meet at the inferred intersection, and END/MID/CEN/INT
   still win when the cursor is on those points.
2. Optional: ellipse–line intersections, spline nearest, and 3D-viewport
   sketch-handle snap parity.

### Open questions

- Should on-segment line snaps show `COL` (current, with a guide) or keep
  `NEA` and reserve `COL` for true extensions only?
- Should alignment refs include quadrant points, or stay endpoints / mids /
  centers (current)?
- Is a dedicated `INT` glyph+label wanted when two inference guides cross,
  or is `ALN` / `COL` with two guides enough (current)?

---

## 3D Shell feature

### Goal

Add a parametric 3D **Shell** (hollow solid) feature in `packages/cad-core`:
wall thickness, inward/outward direction, optional open faces, OCCT
`MakeThickSolid` rebuild, toolbar/inspector/feature-tree UI, and tests.
Keep cad-core host-neutral. Review-only PR; do not merge or publish.
Do not touch `crates/` or `packages/cad-mcp`.

### Done so far

- Domain: `ShellFeature` keeps `sourceFeatureId` (same body ref as fillet/
  chamfer). Added `direction` (`inward` | `outward`, default inward),
  `openFaceKeys` (FaceRef keys), and kept legacy `faceIndices`.
  Migrate maps aliases `targetBodyId` → `sourceFeatureId` and
  `thickness` → `thicknessMm`. Older inward+index hashes still hit BREP cache.
- OCCT: closed shells offset+cut (negative offset inward, positive outward)
  so the result is the wall solid, not the inner core. Open faces call
  `MakeThickSolidByJoin` via occt-wasm `shell` (positive thickness = inward
  on that API) and resolve faces by `openFaceKeys` then legacy indices.
  Failed shells surface a feature-tree error and do not consume the prior body.
- UI: custom `SolidShellIcon`, i18n (en/de/sv/fi/fr), Shell inspector
  (thickness, inward/outward, open-face chips, 3D face pick, Apply/Cancel),
  feature-tree kind icons, `SHELL t` command macro.
- Tests: `features.shell.test.ts` (domain/normalize/hash), geometry
  regression (closed inward/outward + open-top keys), `occtShell.selftest.ts`.

### Files that matter

- `packages/cad-core/src/domain/types.ts` — `ShellFeature` / `ShellDirection`
- `packages/cad-core/src/domain/features.ts` — create/normalize/offset sign
- `packages/cad-core/src/domain/migrate.ts`
- `packages/cad-core/src/domain/features.shell.test.ts`
- `packages/cad-core/src/kernel/occtGeometry.ts` — `shellSolid`
- `packages/cad-core/src/kernel/occtClient.ts` — `occtShellSolid`
- `packages/cad-core/src/kernel/occtShell.selftest.ts`
- `packages/cad-core/src/viewports/rebuildFeatures.ts`
- `packages/cad-core/src/viewports/Viewport3D.tsx` — face pick overlay
- `packages/cad-core/src/ui/FeaturePanel.tsx` — ShellParams + tree icons
- `packages/cad-core/src/tools/icons.tsx` — `SolidShellIcon`
- `packages/cad-core/src/i18n/messages.ts`

### Next 2 steps

1. Click-through: extrude a box, Shell 2 mm inward, pick the top face, confirm
   an open-top cup; fillet an edge on the shelled result.
2. Confirm a pre-existing JSON with `{ kind: "shell", sourceFeatureId, thicknessMm, faceIndices }` still opens and rebuilds.

### Open questions

- Body ref stays `sourceFeatureId` (fillet/chamfer convention). Aliases
  `targetBodyId` / `thickness` are accepted on migrate only — should new
  writes also emit those aliases?
- Apply/Cancel in the inspector finish pick mode / undo the last history
  step; they do not use a separate draft buffer. Is that enough, or should
  Shell stay uncommitted until Apply?
- Open-face pick rays against the source overlay so keys stay stable after
  the shell rebuilds. Outward shells can look slightly offset from the
  result skin.

---

## Instant2D / Instant3D inline measurements (this PR)

### Goal

When highlighting or selecting 2D drawing entities and 3D bodies/features in
`packages/cad-core`, show SolidWorks Instant2D/Instant3D-style live measurement
callouts on the viewport. Selected measurements are editable inline (document
units, optional `mm`/`cm`/`m` suffix). Enter commits one undo step through the
existing document/history path so dependent 3D features rebuild; Escape cancels.
Invalid / non-positive values are rejected. Inspector fields and 2D drag handles
keep working. Review-only PR; do not merge or publish. Do not touch `crates/` or
`packages/cad-mcp`.

### Done so far

- **2D (`CadCanvas` + `inlineMeasurements.ts`)** — Hover and selection of line,
  rect, circle, ellipse, pill, arc, polyline segments, and dimensions show
  on-canvas callouts (length, width/height, radius/diameter, sweep). Multi-select
  collapses to a combined bounding box. Click a selected pill to type a value.
  Hover is a subtle accent stroke; selection stays the existing blue + handles.
- **3D (`Viewport3D` + `featureMeasurements.ts`)** — Hover/select of a body or
  feature shows projected callouts: extrude depth, revolve angle, fillet radius,
  chamfer distance, hole diameter/depth, pattern spacing, and body L×W×H.
  Parameter-bound fields are read-only. Clicking an editable pill patches the
  feature (undo + rebuild). Multi-body selection shows the union bbox only.
- **Shared overlay** — `MeasurementCallouts` HTML pills (theme tokens; 3D
  viewport uses a dark treatment). Parse/apply reuse `parseFieldInput` /
  `applyEntityField`.
- Tests: `inlineMeasurements.test.ts`, `featureMeasurements.test.ts`,
  `MeasurementCallouts.test.tsx` (click-to-edit survives the opening
  mousedown; Enter commits; non-positive values are rejected and leave
  the input open).
- Callouts sit outside the geometry (outward from the entity centre;
  radius beyond the rim) so they do not cover drag handles.
- Focus no longer infinite-loops: `setCanvasSize` is identity-stable,
  and the Focus effect keys only on `viewFocusNonce`.
- Host-neutral: no MCP keys, no product branding.

### Files that matter

- `packages/cad-core/src/domain/inlineMeasurements.ts`
- `packages/cad-core/src/domain/inlineMeasurements.test.ts`
- `packages/cad-core/src/domain/featureMeasurements.ts`
- `packages/cad-core/src/domain/featureMeasurements.test.ts`
- `packages/cad-core/src/ui/MeasurementCallouts.tsx`
- `packages/cad-core/src/ui/MeasurementCallouts.test.tsx`
- `packages/cad-core/src/viewport/CadCanvas.tsx`
- `packages/cad-core/src/viewports/Viewport3D.tsx`
- `packages/cad-core/src/viewports/solidAppearance.ts` (hover glow)
- `packages/cad-core/src/index.css`

### Next 2 steps

1. Click through 2D: hover a line/rect/circle, select, click a pill, type a
   length with `cm` suffix, Enter, Undo. Confirm inspector and handles still
   match. Multi-select two entities and confirm a single bbox pair.
2. In 3D: extrude a profile, hover the body (bbox + depth), select, edit depth
   inline, confirm rebuild. Fillet/hole if present. Confirm hover glow does not
   fight the selection color.

### Open questions

- Typing a line length still keeps the start point (same as inspector). Midpoint
  scaling was left as the previous open question.
- Should 3D face/edge picks show edge length when OCCT polylines are available,
  or stay at body/feature params + cylindrical-face radius (current)?
- Polyline with more than 8 segments shows total length + bbox instead of every
  segment, to avoid clutter.

---

## Bob-inspired cad-mcp upgrades (previous)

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
