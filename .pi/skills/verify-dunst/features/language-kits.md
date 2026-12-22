# Language kits

Install each kit twice in a disposable Git repo. Run conformance against sample apps, gate fixtures, budget baselines and collision proofs.

## Sub-features

- `kit-validation`: reject invalid inputs.
- `kit-install-idempotent`: copy or merge only on first install.
- `kit-conformance-ts`: TypeScript exemptions and oxlint collisions.
- `kit-conformance-python`: `make check`, Ruff and ast-grep collisions.
- `kit-conformance-rust`: `just check`, Clippy and ast-grep collisions.

## How to get to it (user POV)

`bun scripts/kit.ts <language> <repo>` and `bun run test:kits` (or a single suite below).

## Driving it with the CLI

Preconditions: [Doctor and capture](../SKILL.md). Use copies, never edit the fixtures.

```sh
out="$EVIDENCE_DIR/language-kits"
mkdir -p "$out" "$SCRATCH_DIR/not-a-repo"
```

**Validation.** Expect stderr to include `missing an argument`, `no kit for bogus` and `is not the root of a git repo`, respectively.

```sh
capture missing 2 bun scripts/kit.ts
capture bogus 2 bun scripts/kit.ts bogus "$SCRATCH_DIR/not-a-repo"
capture nogit 2 bun scripts/kit.ts python "$SCRATCH_DIR/not-a-repo"
```

**Install twice.**

```sh
for lang in typescript python rust; do
	repo="$SCRATCH_DIR/$lang"
	cp -a "templates/fixtures/$lang/sample" "$repo" && git -C "$repo" init -q || break
	capture "install-$lang-1" 0 bun scripts/kit.ts "$lang" "$repo" || break
	capture "install-$lang-2" 0 bun scripts/kit.ts "$lang" "$repo" || break
done
```

Check `tools/{file-size,width,expiry,markdown}.sh` in each repo. Expect these first-run lines:

- TypeScript: `merged package.json`, `kept src/registry.ts: bun tools/registry.ts writes it`.
- Python: `copied pyproject.toml`, `kept src/app/registry.py: uv run python tools/registry.py writes it`.
- Rust: `kept src/features/mod.rs: cargo run --quiet --package xtask --bin registry writes it`.

No second run prints `copied ` or `merged `.

**Conformance.** Require Node for TypeScript, `uv` and Make for Python, `just`, `rustc`, `cargo`, `cargo-deny` and `cargo-machete` for Rust. Expect `0 fail` for both the kit and collision tests in each suite.

```sh
capture conformance-ts 0 bun run test:kits:ts
capture conformance-py 0 bun run test:kits:python
capture conformance-rs 0 bun run test:kits:rust
```

## Gotchas

- Fill `<fill-*>` placeholders before running an installed kit's own check.
- Use a private `$TMPDIR` per worker. Rust installs ast-grep in the application and builds under its local `target/`.
- Run `sh tools/prepare.sh` after filling each sample. Prime dependency stores and the advisory database before testing `--offline` in linked worktrees. Report blocked suites rather than weakening checks.
