# HANDOFF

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
