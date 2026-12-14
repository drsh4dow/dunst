# Language kits

Language kits install standalone Dunst rules, scripts, and configs into TypeScript, Python, and Rust git repositories and verify each kit against its sample project, gate fixtures, budget baseline flow, and rule-collision proofs.

## Sub-features

- `kit-validation` rejects missing arguments, unknown language names, and non-git directories with exit code `2`.
- `kit-install-idempotent` installs kit files and shared gate scripts into a git repository and makes no copies or merges on a second run.
- `kit-conformance-ts` verifies the TypeScript kit on its sample app, exemption boundaries, budget baseline flow, and oxlint collision proofs.
- `kit-conformance-python` verifies the Python kit on its sample app, `make check`, budget baseline flow, and ruff or ast-grep collision proofs.
- `kit-conformance-rust` verifies the Rust kit on its sample app, `just check`, budget baseline flow, and clippy or ast-grep collision proofs.

## How to get to it (user POV)

- Run `bun scripts/kit.ts <language> <repo>` for `typescript`, `python`, or `rust`.
- Run `bun run test:kits:ts`, `bun run test:kits:python`, `bun run test:kits:rust`, or `bun run test:kits`.

## Driving it with the CLI

Preconditions:

- `REPO_ROOT`, `EVIDENCE_DIR`, `SCRATCH_DIR`, and `TMPDIR` are set per [SKILL.md](../SKILL.md), outside `$REPO_ROOT`.
- Doctor reports `doctor=ok`.
- Run `mkdir -p "$EVIDENCE_DIR/language-kits"`.

- **Invalid target rejection.** Invoke `scripts/kit.ts` on an unknown language and on a non-git directory. Run `mkdir -p "$SCRATCH_DIR/not-a-repo" && { rc=0; bun scripts/kit.ts bogus "$SCRATCH_DIR/not-a-repo" || rc=$?; echo "bogus_exit=$rc"; rc=0; bun scripts/kit.ts python "$SCRATCH_DIR/not-a-repo" || rc=$?; echo "nogit_exit=$rc"; } >"$EVIDENCE_DIR/language-kits/invalid.stdout.txt" 2>"$EVIDENCE_DIR/language-kits/invalid.stderr.txt"`. Both commands exit `2`, and stderr reports `no kit for bogus` and `is not the root of a git repo`.
- **Install TypeScript kit and check idempotency.** Copy the TypeScript sample into `$SCRATCH_DIR/ts-repo`, initialize git, and install twice. Run `cp -a "$REPO_ROOT/templates/fixtures/typescript/sample" "$SCRATCH_DIR/ts-repo" && git -C "$SCRATCH_DIR/ts-repo" init -q && bun scripts/kit.ts typescript "$SCRATCH_DIR/ts-repo" >"$EVIDENCE_DIR/language-kits/install-ts-1.txt" && bun scripts/kit.ts typescript "$SCRATCH_DIR/ts-repo" >"$EVIDENCE_DIR/language-kits/install-ts-2.txt"`. First run exits `0`, prints `merged package.json` and `kept src/registry.ts: bun tools/registry.ts writes it`, and copies `tools/file-size.sh`, `tools/width.sh`, `tools/expiry.sh`, and `tools/markdown.sh`. Second run exits `0` with no `copied ` or `merged ` lines.
- **Install Python kit and check idempotency.** Copy the Python sample into `$SCRATCH_DIR/py-repo`, initialize git, and install twice. Run `cp -a "$REPO_ROOT/templates/fixtures/python/sample" "$SCRATCH_DIR/py-repo" && git -C "$SCRATCH_DIR/py-repo" init -q && bun scripts/kit.ts python "$SCRATCH_DIR/py-repo" >"$EVIDENCE_DIR/language-kits/install-py-1.txt" && bun scripts/kit.ts python "$SCRATCH_DIR/py-repo" >"$EVIDENCE_DIR/language-kits/install-py-2.txt"`. First run exits `0`, prints `copied pyproject.toml` and `kept src/app/registry.py: uv run python tools/registry.py writes it`. Second run exits `0` with no `copied ` lines.
- **Install Rust kit and check idempotency.** Copy the Rust sample into `$SCRATCH_DIR/rs-repo`, initialize git, and install twice. Run `cp -a "$REPO_ROOT/templates/fixtures/rust/sample" "$SCRATCH_DIR/rs-repo" && git -C "$SCRATCH_DIR/rs-repo" init -q && bun scripts/kit.ts rust "$SCRATCH_DIR/rs-repo" >"$EVIDENCE_DIR/language-kits/install-rs-1.txt" && bun scripts/kit.ts rust "$SCRATCH_DIR/rs-repo" >"$EVIDENCE_DIR/language-kits/install-rs-2.txt"`. First run exits `0`, prints `kept src/features/mod.rs: cargo run --quiet --package xtask --bin registry writes it`. Second run exits `0` with no `copied ` or `merged ` lines.
- **TypeScript kit conformance.** Require `kit_bin_node=ok` from Doctor. Run `bun run test:kits:ts >"$EVIDENCE_DIR/language-kits/conformance-ts.stdout.txt" 2>"$EVIDENCE_DIR/language-kits/conformance-ts.stderr.txt"`. Exit code is `0` with `0 fail` across `templates/typescript.test.ts` and `templates/collisions.test.ts`.
- **Python kit conformance.** Require `uv` and `make` from Doctor. Run `bun run test:kits:python >"$EVIDENCE_DIR/language-kits/conformance-py.stdout.txt" 2>"$EVIDENCE_DIR/language-kits/conformance-py.stderr.txt"`. Exit code is `0` with `0 fail` across `templates/python.test.ts` and `templates/python-collisions.test.ts`.
- **Rust kit conformance.** Require `just`, `rustc`, `cargo`, `cargo-deny`, and `cargo-machete` from Doctor. Run `bun run test:kits:rust >"$EVIDENCE_DIR/language-kits/conformance-rs.stdout.txt" 2>"$EVIDENCE_DIR/language-kits/conformance-rs.stderr.txt"`. Exit code is `0` with `0 fail` across `templates/rust.test.ts` and `templates/rust-collisions.test.ts`.
- **Proof.** Confirm the invalid-target transcripts, all six kit install reports (`install-*-1.txt` and `install-*-2.txt`), and each conformance transcript exist under `$EVIDENCE_DIR/language-kits` after `$SCRATCH_DIR` cleanup.

## Gotchas

- `scripts/kit.ts` checks for `<repo>/.git` and fails if the target directory is not a git repository root.
- Kit templates intentionally ship `<fill-*>` placeholders that the consuming repository fills after `scripts/kit.ts` runs. Running a kit's own `check` before filling placeholders fails by design.
- `templates/rust.test.ts` caches Cargo builds and `@ast-grep/cli` in `$TMPDIR/dunstify-rust-kit`, falling back to `/tmp/dunstify-rust-kit` when `TMPDIR` is unset. Never run two Rust kit conformance suites sharing the same `TMPDIR`.
- Conformance tests run `bun install`, `uv sync`, and `cargo deny fetch` in fresh scratch directories. An offline environment without populated package caches causes those commands to fail. Report that unmet precondition rather than weakening the suite.
- Do not edit `templates/` or `scripts/` from a verification run. Copy samples into `$SCRATCH_DIR` instead.
