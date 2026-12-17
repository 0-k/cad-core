# HANDOFF

## Compact 3D chrome and per-layer visibility (this PR)

### Goal

Compact the stacked 3D viewport chrome + status bar into one thin icon-menu
row, keep every previous command reachable (including 2D status/aids), and
add a per-layer visibility dropdown on the layer eye so the sketch-plane
**fill and outline** can be hidden in both 2D and 3D while that layer’s
lines and objects stay.

### Done so far

- 3D chrome (`viewport-3d-chrome`) portals into the shared status bar.
  One row of icon menus: Model, Select, Sketch, View, Display, File.
  Hover shows the menu name; click opens the dropdown. Keyboard shortcuts
  are unchanged. `ViewportChromeSlot` still renders at the end of the
  chrome; `StatusBarSlot` still renders on the status bar.
- Status bar (2D and 3D): short status, coordinates, zoom; OSNAP / SNAP /
  GRID / ORTHO live in an Aids menu. Line-style toggles still appear when
  a 2D entity is selected.
- Layer eye is a dropdown (not a toggle) with:
  - **Show** — plane fill + outline + content
  - **Hide layer & content** — `visible: false` (plane and entities)
  - **Hide layer only** — `showPlane: false`, entities stay (`visibleEntities`)
  - **Show only this layer & content** — isolate this layer
  - **Show all layers** — companion of isolate; restores `visible` on every
    layer and leaves per-layer `showPlane` as-is
- 2D `CadCanvas` and 3D `addLayerPlanes` both skip the plane **fill and
  outline** when `layerShowsSketchPlaneRect` is false. The global Plane
  cycle (off / active layer / all) remains in the Sketch menu. It does
  not conflict: it is a 3D overlay filter ANDed with `showPlane`. 2D never
  had that cycle; per-layer hide applies in 2D regardless.

### Files that matter

- `packages/cad-core/src/ui/ChromeMenu.tsx` — click menus + chrome host
- `packages/cad-core/src/ui/StatusBar.tsx`, `Viewport3DChrome.tsx`,
  `viewports/Viewport3D.tsx`, `App.tsx`, `index.css`
- `packages/cad-core/src/ui/LayerVisibilityMenu.tsx`, `LayerPanel.tsx`
- `packages/cad-core/src/domain/layers.ts`, `domain/types.ts` (`showPlane`)
- `packages/cad-core/src/viewport/CadCanvas.tsx`
- `packages/cad-core/src/store/cadStore.ts` (`applyLayerVisibility`)

### Next 2 steps

1. Click through 2D and 3D: hide layer only on the active layer and
   confirm the blue fill + dashed outline disappear while sketch lines
   remain; hide layer & content and confirm lines go too.
2. Resize a narrow window and confirm the merged 3D bar stays one row
   (hint truncates) and menus still open upward from the status bar.

### Open questions

- Should 2D also honor the global Plane cycle (off / active / all), or
  stay per-layer-only as it is today?
- Isolate currently sets other layers to `visible: false` (hides their
  content too), matching “show only this layer & content”.

---

## Phase 0: 3D kernel foundations (previous)

Plan: cad-core 3D geometry kernel, revision 2. Phase 0 only. No solid
operations. Christian approved execution; this is not permission to merge.

### Goal

Add `crates/cad-kernel-3d` and `crates/cad-geom-curves` (Apache-2.0) with
math types, a validator skeleton, a native serialization format, a test
harness layout, a version/capability API, WASM output in a separate folder,
and written tolerance / provenance decisions. Do not change the 2D kernel
or editor modelling features.

### Done so far

- Workspace members: `crates/cad-geom-curves`, `crates/cad-kernel-3d`.
- Shared curve layer: lines, arcs, circles, ellipses; frames; 2D-on-plane
  and space curves; evaluation, derivatives; chord-tolerance tessellation;
  unit tests.
- 3D crate module skeleton (`api`, `wasm`, `math`, `geom`, `topo`, `ops`,
  `mesh`, `exchange`, `provenance`, `validate`). Empty operations list.
- `kernel3d_version` / `kernel3d_capabilities` (API version 0, no ops).
- Native JSON format `cad-kernel-3d-native` v0; empty-model round trip.
- Validator skeleton (id / cycle checks; empty model is valid).
- `TOLERANCES.md`, `DECISIONS.md` (including provenance / stable ids
  across direct edits).
- `pnpm build:wasm3d` → `packages/cad-core/src/kernel3d/pkg/`.
- 2D kernel crate, WASM API, and `packages/cad-core/src/kernel/pkg` left
  unchanged.

### Files that matter

- `crates/cad-geom-curves/`
- `crates/cad-kernel-3d/` (`src/`, `TOLERANCES.md`, `DECISIONS.md`, `tests/`)
- `Cargo.toml` (workspace members)
- `package.json` (`build:wasm3d` only; package versions not bumped)
- `packages/cad-core/src/kernel3d/pkg/`
- `HANDOFF.md`, `THIRD_PARTY_NOTICES`, root `README.md`

### Next 2 steps

1. Christian reviews the skeleton, documents, and the Phase 0 defaults
   below; change them here if he disagrees.
2. Phase 1 (separate PR, not this one): faceted extrude/revolve, simple
   booleans, curve-profile input tessellated to polygons, planar direct
   edits, tessellation with face/edge ids. Do not start that in this PR.

### Open questions

Defaults used because Christian has not answered. He can change them:

1. Crate name: **cad-kernel-3d**.
2. 3D crate **does not** depend on `cad-kernel` in Phase 0. 2D public WASM
   API unchanged.
3. **No** CI workflow added.
4. **No** truck or other kernel crates. Own code only.
5. Shared curve layer is **crates/cad-geom-curves**.
6. Curve layer represents plane-placed and spaceless curves. **No** 3D
   sketch document feature in the editor.
7. **Do not** move or change `faceOffset`, `edgeMove`, `imprint`.

Also recorded in `DECISIONS.md`: curve layer reaches TypeScript later
**through the 3D WASM**, not a second WASM package.

### Added in this PR

- `crates/cad-geom-curves` (Apache-2.0, no third-party deps)
- `crates/cad-kernel-3d` (Apache-2.0)
- WASM build `build:wasm3d` and committed `kernel3d/pkg`
- Tolerance and decision docs; provenance id scheme
- Version/capability API and tests
- `serde_json` (MIT OR Apache-2.0) for native serialization; wasm-bindgen /
  serde / serde-wasm-bindgen / console_error_panic_hook as in the 2D crate

### Still missing

- All solid operations (extrude, revolve, boolean, …)
- Curve profiles, Euler operators, body tessellation
- Robust predicates, STEP, fillets, editor backend slot
- WASM exports for curve eval/tessellate (native tests only in Phase 0)
- CI test workflow (explicitly not added)
- Splines

---

## npm 0.1.0 release (previous)

### Goal

Make cad-core installable from npm as **0.1.0** (`@materialssystems/*`),
set the LGPL written-offer contact to hello@materials.systems, and
relicense our 2D kernel crate/WASM package from MIT to Apache-2.0 without
changing runtime behaviour.

### Done so far

- Consumer packages: `@materialssystems/cad-core@0.1.0` (Apache-2.0) and
  `@materialssystems/cad-kernel@0.1.0` (Apache-2.0). Demo/workspace stay
  private.
- Library build (`tsc` + asset copy) emits ESM JS + `.d.ts` into `dist/`.
  `exports` / `main` / `types` / `files` point at the published layout
  (dist, README, LICENSE, NOTICE, THIRD_PARTY_NOTICES, committed WASM).
- Demo depends on `@materialssystems/cad-core` and typechecks/builds
  against the built package.
- LGPL contact is hello@materials.systems in README / NOTICE /
  THIRD_PARTY_NOTICES. Boundary check still forbids host branding in UI
  source; it allows the public npm scope, contact email, and GitHub URL.
- `crates/cad-kernel` `license = "Apache-2.0"`. NOTICE/README treat the
  whole project as Apache-2.0 except OCCT (LGPL-2.1).
- i_overlay, wasm-bindgen, and serde MIT copyright + licence texts added
  to THIRD_PARTY_NOTICES and shipped with the kernel package.
- `PUBLISHING.md`, `CHANGELOG.md` (0.1.0), and a manual
  `workflow_dispatch` publish workflow (secret `NPM_TOKEN`).
- npm org **`materialssystems`** exists. `@materialssystems/cad-kernel@0.1.0`
  is published. `@materialssystems/cad-core@0.1.0` was submitted with npm
  **staged publishing** and is waiting on maintainer 2FA approval on
  npmjs.com.

### Files that matter

- `packages/cad-core/package.json`, `tsconfig.build.json`,
  `scripts/copy-dist-assets.mjs`
- `packages/cad-core/src/kernel/pkg/package.json` (WASM npm package)
- `crates/cad-kernel/Cargo.toml`
- `NOTICE`, `THIRD_PARTY_NOTICES`, `README.md` (root and package copies)
- `apps/demo/package.json`, `apps/demo/src/main.tsx`
- `scripts/check-core-boundary.mjs`
- `PUBLISHING.md`, `.github/workflows/publish.yml`

### Next 2 steps

1. Maintainer: if a cad-core 0.1.0 stage was submitted from an older
   tree, reject it and `npm stage publish` again from this tree (Share
   fallback + `statusMessage` belong in 0.1.0). Then approve with 2FA
   on npmjs.com. Confirm with
   `npm view @materialssystems/cad-core dist-tags`.
2. Smoke-test a host app: `npm install @materialssystems/cad-core` and
   mount the shell with Vite (`fonts`, `styles.css`, `mountCadApp`).

### Open questions

- Should `@materialssystems/cad-kernel` stay a separately published
  package, or exist only as files inside cad-core after the first
  release?
- Hosts without Vite need another way to resolve `occt-wasm` `?url`
  imports and the kernel worker (`new URL(..., import.meta.url)`).
