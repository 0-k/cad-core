# HANDOFF

## Goal

Execute the cad-core gaps plan after the AutoCAD MCP Pro comparison: ASCII DXF import (and spline/text export), a separate agent-tool package, drawing checks, then document DWG as outside conversion. Do not merge, publish npm, or deploy.

## Done so far

1. **DXF import + export gaps** — ASCII DXF reader maps LINE, CIRCLE, ARC, LWPOLYLINE, POLYLINE, SPLINE, TEXT, MTEXT, DIMENSION (linear/aligned), INSERT (exploded), and axis-aligned ELLIPSE. Layers and line styles are kept. Skipped types are counted. Export writes SPLINE, TEXT, and DIMENSION. Editor Open (launch + command palette) accepts JSON and DXF. Tests: cad-core round-trip and `packages/cad-core/src/io/fixtures/other-cad-sample.dxf`. Binary DXF is rejected.

2. **Agent interface** — New package `@materialssystems/cad-mcp` (stdio). Tools: `create_drawing`, `add_entities`, `list_entities`, `set_title_block`, `run_checks`, `export_drawing`. No agent-protocol code in cad-core. Headless API is `@materialssystems/cad-core/headless`. Original tools; not a port of other CAD agent servers. OpenCascade WASM is browser/Vite-worker only, so 3D and STEP are not offered.

3. **Drawing checks** — Empty title-block fields, entities outside the sheet, open outlines that look intended to be closed, dimension shown-vs-measured, duplicate/overlapping entities. Each report says what it looked at and when it could not check.

4. **Drafting standards** — Left unbuilt (see below).

5. **Sheet generators** — Left unbuilt (see below).

6. **DWG** — Documented: convert to ASCII DXF with an outside converter (e.g. ODA File Converter), then import. No DWG library. LibreDWG not linked (GPL-3.0 vs Apache-2.0).

## Files that matter

- `packages/cad-core/src/io/dxfParse.ts`, `dxfImport.ts`, `dxf.ts`, `openDocument.ts`
- `packages/cad-core/src/io/fixtures/other-cad-sample.dxf`
- `packages/cad-core/src/io/dxf.test.ts`
- `packages/cad-core/src/domain/checks.ts`, `checks.test.ts`
- `packages/cad-core/src/headless.ts`
- `packages/cad-core/src/ui/CommandPalette.tsx`, `core/slots/NeutralLaunch.tsx`, `routing.tsx`
- `packages/cad-mcp/` (session, server, tests, README)
- `packages/cad-core/README.md` (open/DWG/checks)

## Next 2 steps

1. Review DXF mapping on real AutoCAD/LibreCAD files (INSERT nested, DIMENSION variants).
2. If a licensed source for ISO 7200 / 5457 / fits / GD&T tables is available, add those as optional standards; otherwise keep them unbuilt.

## Open questions

- **ISO tables:** No source we are allowed to copy was available in this repo. Size/fit/GD&T tables were not invented.
- **Sheet generators:** Mechanical views, floor plans, and P&ID need real symbol libraries and projection pipelines. Not started.
- **OCCT in Node:** cad-core loads WASM via Vite `?url` + worker. Agent package does not promise 3D/STEP.
- **Binary DXF:** Still out of scope; not seen as required by the included sample.
