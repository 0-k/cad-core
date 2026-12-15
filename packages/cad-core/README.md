# `cad-core`

Neutral CAD engine, document model, OCCT bindings, 2D/3D viewports, and a
shell with extension slots. Apache-2.0 (see `LICENSE`). This package is
`private: true` for now — it is not published.

Vite apps consume TypeScript/TSX **source** via `"exports"` (no separate
build step).

## Plugin API

```ts
import {
  registerExtension,
  CadRoot,
  applyStoredTheme,
  useCadStore,
  type CadExtension,
  type CadCoreState,
  type StoreSliceFactory,
} from "cad-core";
import "cad-core/fonts";
import "cad-core/styles.css";

registerExtension({
  id: "host",
  Header: HostHeader,
  Landing: HostLaunch,
  storeSlice: ((set, get) => {
    /* extra zustand fields */
    return {};
  }) satisfies StoreSliceFactory,
});

applyStoredTheme();
// render <CadRoot />
```

Core defaults: empty title-block company, theme key `cad-theme`, locale
storage key `cad-locale`, generic `CAD` chrome. Hosts override with
`setCoreConfig()` **before** the store is created, and register
`storeSlice` extensions before importing `useCadStore`.

Slots: header, routes/landing, toolbar, feature-panel tabs, right rail,
status bar, viewport 3D chrome, shell extras/effects, document
`persist.normalize` / `persist.pruneRefs`, document lifecycle,
`onEnter3d`, `storeSlice`, `viewport3d` overlays.

## Demo

`apps/demo` in this monorepo is a standalone Vite app that imports only
this package (local files, self-hosted fonts, no cloud).

## Notices

OCCT (via `occt-wasm`) is LGPL-2.1. IBM Plex is SIL OFL-1.1. See
`THIRD_PARTY_NOTICES` and `src/core/fonts/NOTICE.md`.

## Contact: TODO(maintainer) — address to be set before public release

A written offer to provide OCCT corresponding source on a physical
medium (LGPL-2.1) is available from the copyright holders of this
package for three years after each distribution. Fill in a maintainer
contact address here before any public release. Do not invent an email
until that address is known.
