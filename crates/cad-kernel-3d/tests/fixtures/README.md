# Kernel comparison fixtures

Phase 0 has no solid operations, so this directory is empty of cases.

From Phase 1, each case is a folder `tests/fixtures/<case>/` with:

- `input.json` — or a short description of the construction
- `expected.md` / `expected.json` — volume, face counts, and other metrics
- optional serialized native body

A fixture is never deleted or loosened to make a test pass. If behaviour
changes on purpose, the PR must explain the change.

Starter set (from the plan, later phases):

- `box-60x40x20` — 48.00 cm³
- `box-through-hole-d10` — 46.43 cm³ (Phase 2 exact cylinder)
- `shell-2mm-60x40x20` — 15.74 cm³ (Phase 5)
