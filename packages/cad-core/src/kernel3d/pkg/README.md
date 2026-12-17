# cad-kernel-3d WASM

3D CAD kernel (Phase 0 foundations) compiled to WebAssembly from
`crates/cad-kernel-3d`. Apache-2.0.

This is the committed `wasm-pack --target web` output of `pnpm build:wasm3d`.
It is **not** an npm package in Phase 0 (do not publish). The 2D kernel
WASM in `src/kernel/pkg` is unchanged.

```js
import init, { kernel3d_version, kernel3d_capabilities } from "./cad_kernel_3d.js";
await init();
kernel3d_version();        // { api: 0, crate: "0.1.0" }
kernel3d_capabilities();   // []
```

The WASM binary is resolved via `new URL('cad_kernel_3d_bg.wasm', import.meta.url)`.
Third-party crates linked into the WASM are documented in
`THIRD_PARTY_NOTICES` (repo root and this folder).
