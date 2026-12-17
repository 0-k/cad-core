# HANDOFF

## Inspector dimensions + 2D drag handles

### Goal

Let a selected sketch object’s dimensions be typed in the inspector
(Enter / blur apply, Escape cancels) and dragged in the 2D viewport via
handles, using the existing document/history path so dependent 3D
features rebuild.

### Done so far

- Inspector entity cards are editable fields (document unit; optional
  `mm`/`cm`/`m` suffix). Invalid or non-positive sizes are rejected.
- Select-tool handles on the selected object only: line endpoints + body,
  rect/pill corners and edge midpoints + body, circle rim radius + centre,
  ellipse rx/ry + centre, arc ends/radius/centre, polyline vertices,
  spline control points, dimension ends, text origin.
- Drag uses grid/object/ortho snap (ignores self), live length/position
  readout, one undo step per gesture (`setDocLive` + `commitGesture` +
  `solveConstraints`). Escape restores the pre-drag document.
- Tests: `packages/cad-core/src/domain/entityEdit.test.ts`.
- Rust kernels / WASM API unchanged.

### Files that matter

- `packages/cad-core/src/domain/entityEdit.ts` — parse/apply + handle math
- `packages/cad-core/src/domain/entityEdit.test.ts`
- `packages/cad-core/src/ui/Inspector.tsx` — `DimInput` + field list
- `packages/cad-core/src/viewport/CadCanvas.tsx` — draw/hit/drag handles
- `packages/cad-core/src/viewport/snap.ts` — `ignoreIds` while dragging

### Next 2 steps

1. Merge after #3 / #4 (they also touch `CadCanvas.tsx` and, for #4,
   `Inspector.tsx`); resolve those conflicts first.
2. Optional: driven-dimension overlay (double-click like constraints)
   and 3D-viewport sketch-handle parity.

### Open questions

- Should typing a line length keep the start point (current) or the
  midpoint?
- Should a locked layer block inspector edits as well as handles?
- Multi-selection: handles draw on every selected entity; only one
  drags at a time.

### Likely conflicts with open PRs

| PR | Overlap |
|----|---------|
| #3 compact 3D chrome / layer visibility | `CadCanvas.tsx` (2D layer-plane fill), `HANDOFF.md`. We did not change `types.ts`. |
| #4 DXF import / drawing checks | `Inspector.tsx`, `CadCanvas.tsx`, `HANDOFF.md`. |
| #5 3D kernel phase 0 | `HANDOFF.md` only among editor files. |

Keep this diff focused: no `types.ts`, kernel, package version, or CI.

---

## Previous: npm 0.1.0 publish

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
