# HANDOFF

## Goal

Compact the stacked 3D viewport chrome + status bar into one thin icon-menu
row, keep every previous command reachable (including 2D status/aids), and
add a per-layer visibility dropdown on the layer eye so the sketch-plane
**fill and outline** can be hidden in both 2D and 3D while that layer’s
lines and objects stay.

## Done so far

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

## Files that matter

- `packages/cad-core/src/ui/ChromeMenu.tsx` — click menus + chrome host
- `packages/cad-core/src/ui/StatusBar.tsx`, `Viewport3DChrome.tsx`,
  `viewports/Viewport3D.tsx`, `App.tsx`, `index.css`
- `packages/cad-core/src/ui/LayerVisibilityMenu.tsx`, `LayerPanel.tsx`
- `packages/cad-core/src/domain/layers.ts`, `domain/types.ts` (`showPlane`)
- `packages/cad-core/src/viewport/CadCanvas.tsx`
- `packages/cad-core/src/store/cadStore.ts` (`applyLayerVisibility`)

## Next 2 steps

1. Click through 2D and 3D: hide layer only on the active layer and
   confirm the blue fill + dashed outline disappear while sketch lines
   remain; hide layer & content and confirm lines go too.
2. Resize a narrow window and confirm the merged 3D bar stays one row
   (hint truncates) and menus still open upward from the status bar.

## Open questions

- Should 2D also honor the global Plane cycle (off / active / all), or
  stay per-layer-only as it is today?
- Isolate currently sets other layers to `visible: false` (hides their
  content too), matching “show only this layer & content”.
