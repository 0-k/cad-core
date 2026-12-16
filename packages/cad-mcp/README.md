# `@materialssystems/cad-mcp`

Agent tools for `@materialssystems/cad-core` drawings. This package is
separate from cad-core so the core stays host-neutral (the core boundary
check rejects agent-protocol message keys).

Tools (stdio):

- `create_drawing`
- `add_entities`
- `list_entities`
- `set_title_block`
- `run_checks`
- `export_drawing` (`json`, `dxf`, `svg`)

Not offered: 3D solids and STEP. cad-core loads OpenCascade WASM with Vite
`?url` imports and a browser worker; that does not run as a Node API here.

DWG: convert to ASCII DXF with an outside converter (for example the ODA
File Converter), then use cad-core’s DXF importer. Do not link LibreDWG
(GPL-3.0; cad-core is Apache-2.0).

```sh
node packages/cad-mcp/dist/index.js
```

This is original tooling for cad-core. It is not a port of other CAD agent
servers.
