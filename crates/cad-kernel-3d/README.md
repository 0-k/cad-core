# cad-kernel-3d

3D CAD geometry kernel for cad-core (Apache-2.0), compiled to WASM.

Phase 0 is foundations only: math types, the shared curve crate, a B-rep
module skeleton, a validator skeleton, native JSON serialization, and a
version/capability API. There are **no solid operations** yet.

See `TOLERANCES.md` and `DECISIONS.md`.

```sh
cargo test -p cad-geom-curves -p cad-kernel-3d
cargo test -p cad-kernel
cargo build -p cad-geom-curves --target wasm32-unknown-unknown
pnpm build:wasm3d
```
