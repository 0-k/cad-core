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

## Unified Layers & Actions + Sketch on 3D Face (this PR)

### Goal

Merge the separate Layers panel and Actions/Features panel into one
unified tree in `packages/cad-core`, and add SolidWorks-style sketch-on-face:
select a 3D body, hover/select a face with a clear highlight, then start a
2D sketch to auto-create a sketch layer aligned to that face. Keep cad-core
host-neutral. Review-only PR; do not merge or publish.

### Done so far

- **Unified Layers & Actions view** — one left-rail panel. Layers/sketch
  planes are parent nodes; associated sketches and 3D features nest under
  the layer they live on. Layer visibility/lock/hide-plane controls and
  feature reorder / delete / rollback / suppress stay in the same tree.
  Host `featurePanelTabs` still render as extra tabs.
- **Layer↔action model** — `buildLayerActionTree(doc)` (pure) groups
  feature trees by the sketch plane of each root. Join/cut stays under the
  target body; the cut sketch stays on its own layer. Unassigned features
  (no sketch/entities) list under “Other features”.
- **Sketch on 3D face** — selecting a body, then hovering a face, shows a
  cyan hover overlay (distinct from the blue/green selected-face overlay).
  Clicking a face of the selected body selects that face. Starting 2D
  sketch (toolbar 2D or Draw group) while a planar face is selected
  auto-creates a custom sketch layer from the face origin/normal/basis and
  switches to 2D. Existing XY/XZ/YZ sketching and saved documents are
  unchanged when no planar face is selected.
- Tests: `layerActionTree.test.ts`, `sketchOnFace.test.ts`, plus hover/
  body-then-face selection helpers in `sceneSelection.test.ts`.

### Files that matter

- `packages/cad-core/src/domain/layerActionTree.ts` (+ `.test.ts`)
- `packages/cad-core/src/domain/sketchOnFace.ts` (+ `.test.ts`)
- `packages/cad-core/src/domain/sceneSelection.ts` (hover / body→face)
- `packages/cad-core/src/ui/FeaturePanel.tsx`, `LayerPanel.tsx` (`LayerTreeRow`)
- `packages/cad-core/src/App.tsx`, `ui/Toolbar.tsx`
- `packages/cad-core/src/viewports/Viewport3D.tsx`, `facePick.ts`
- `packages/cad-core/src/store/cadStore.ts` (`beginSketch`, `addLayerOnFace`)

### Next 2 steps

1. Click through 3D: select a body, hover faces (cyan), click a planar
   face (green), press 2D — confirm a Face N layer appears under Layers &
   Actions and the 2D canvas is on that plane.
2. Confirm host `featurePanelTabs` (BOM, etc.) still switch in the unified
   panel, and layer eye menu options are unchanged.

### Open questions

- Should clicking 2D with a *non-planar* face selected stay on the active
  standard plane (current) or refuse with a hint?
- Should a second sketch on the same face reuse the existing Face layer
  or always create a new one (current: always new, like SolidWorks)?

## Help / Feature Tree & Icons Reference (this PR)

### Goal

Add an in-app Help / Feature Tree & Icons Reference to `cad-core`, opened
from a `?` (Help) button in the toolbar **and** the top header bar, with
language switching. Show how the feature tree is organized, list tree
actions with their real icons, and render every cad-core tool from the
live icon components (no duplicated SVG). Keep cad-core host-neutral.
Review-only PR; do not merge or publish.

### Done so far

- Toolbar `?` button (CircleHelp) in the actions group, and the same
  control on the right of the top header bar, open one shared Help
  drawer (`helpOpen` in the cad store). Close via the header button,
  backdrop click, or Escape (capture-phase, so it does not also cancel
  the current tool).
- Feature tree overview: document & parameters, layers & sketch planes,
  feature history, bodies — plus reorder / delete / rollback / suppress
  with the same Lucide icons the Features panel uses.
- Filterable tool & icon reference built from `TOOL_CATALOG` (parent tools
  and subtools reuse catalog icon components). Extra rows for Layers &
  Visibility and App Bar use the same icons as those chrome surfaces.
  Groups: All, Navigate, 2D Sketch, Modify, Boolean 2D, Constraints,
  3D Features, 3D Boolean, Layers & Visibility, App Bar.
- Language switcher in the Help header calls `writeSharedLocale` so the
  rest of the app stays in sync. Help copy is translated for en / de / sv /
  fi / fr. Missing 3D tool i18n rows (measure, chamfer, loft, …) were added
  so every catalog tool has a localized name and description.
- Tests: catalog identity + filter, locale key completeness, overlay
  open/filter/language, toolbar Help button, header Help button.

### Files that matter

- `packages/cad-core/src/ui/help/helpCatalog.ts` — reference data, groups, filter
- `packages/cad-core/src/ui/help/HelpOverlay.tsx` — drawer UI + store host
- `packages/cad-core/src/ui/Toolbar.tsx` — toolbar Help button
- `packages/cad-core/src/core/slots/NeutralHeader.tsx` — header Help button
- `packages/cad-core/src/App.tsx` — shared Help overlay host
- `packages/cad-core/src/i18n/helpMessages.ts` — Help strings per locale
- `packages/cad-core/src/i18n/messages.ts` — merge Help UI + missing tool rows
- `packages/cad-core/src/index.css` — Help overlay styles
- `packages/cad-core/src/ui/help/*.test.ts(x)`, `i18n/helpMessages.test.ts`,
  `ui/Toolbar.test.tsx`, `core/slots/NeutralHeader.test.tsx`

### Next 2 steps

1. Click through the Help drawer in 2D and 3D: confirm icons match the
   toolbar, group chips filter, language switch updates the shell, Escape
   closes Help without resetting the active tool.
2. Decide whether Help should also list 3D chrome menus (Model / Select /
   Sketch / View / Display) and status-bar Aids, or stay toolbar + feature
   tree + layers as in this PR.

### Open questions

- Should 2D/3D viewport mode (text buttons, not icons) appear in App Bar?
- English still uses “Mirror” for both sketch mirror and feature mirror;
  groups distinguish them. Use a distinct 3D label?
- Command-palette letter shortcuts (V, L, …) are 2D-only today; Help still
  shows them on those tools.


---

## Bob-inspired cad-mcp upgrades (previous)

### Goal

Upgrade `@materialssystems/cad-mcp` with a one-screen help/spec grammar
and bundled `SKILL.md`, a machine-readable 2D check report after every
drawing operation, and a non-interactive CLI that shares one operation
layer with the MCP server. Keep cad-core host-neutral (no MCP keys in
core). Do not start 3D kernel Phase 1. Review-only PR; do not merge or
publish.

### Done so far

- Shared operation layer (`operations.ts`) with two thin front-ends:
  MCP `server.ts` and CLI `cli.ts`. `cad-mcp` with no args is still
  MCP stdio; any op name runs the CLI.
- `help` / `spec` print the full tool grammar, parameters, and examples
  on one screen (≤ 60 lines). Bundled agent skill: `packages/cad-mcp/SKILL.md`.
- Every drawing op returns JSON `checks`: 2D closed/open outlines,
  bounding box, out-of-sheet, overlaps, dimension mismatch, plus the
  full cad-core drawing-check `reports` from PR #4. `couldNotCheck` is
  set when a check did not run. `threeD` is explicitly out of scope.
- Tests: help output, check-report shape, CLI/MCP parity (same op names,
  CLI flags parse to the same args MCP schemas accept).

### Files that matter

- `packages/cad-mcp/src/spec.ts` — grammar / HELP_TEXT
- `packages/cad-mcp/src/operations.ts` — shared ops
- `packages/cad-mcp/src/checks.ts` — per-op JSON check report
- `packages/cad-mcp/src/cli.ts` — non-interactive CLI
- `packages/cad-mcp/src/server.ts` — MCP front-end
- `packages/cad-mcp/SKILL.md`
- `packages/cad-mcp/src/*.test.ts`
- `packages/cad-mcp/README.md`

### Next 2 steps

1. Review help text and check-report field names against agent callers;
   add a `set_sheet` op if document-mode overflow checks need to be
   reachable without editing JSON.
2. Optional: persist MCP sessions to `--doc` as well, or add stdin
   pipelines (`cad-mcp add_entities --json -`).

### Open questions

- Should the default CLI `--doc` file live in cwd
  (`cad-mcp-drawing.json`) or require an explicit path?
- Is title-block emptiness a named `checks` slice, or is `reports[]`
  enough (current)?
- Agents may want `--raw` on `export_drawing` to print DXF/SVG without
  the JSON wrapper.
