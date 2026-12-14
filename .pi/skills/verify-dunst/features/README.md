# Dunst verification map

This directory holds the maintained recipes for verifying user-visible Dunst behavior through its real command line entry points. Read this index before running a feature check, then follow the matching feature file.

## Baseline preconditions

- Start from the Dunst checkout root (`REPO_ROOT=$(git rev-parse --show-toplevel)`).
- Install dependencies with `bun install --frozen-lockfile`.
- Create a unique private run directory `RUN_DIR` under `${XDG_CACHE_HOME:-$HOME/.cache}/dunst-verify` per [SKILL.md](../SKILL.md), with `EVIDENCE_DIR="$RUN_DIR/evidence"`, `SCRATCH_DIR="$RUN_DIR/scratch"`, and `TMPDIR="$SCRATCH_DIR/tmp"` outside `$REPO_ROOT`.
- Run the Doctor check in [SKILL.md](../SKILL.md) and confirm `doctor=ok`.
- Confirm `bun`, `uv`, `make`, and `git` are on `PATH` before driving pilot recipes.
- Check `node`, `just`, `rustc`, `cargo`, `cargo-deny`, and `cargo-machete` before driving kit conformance recipes.

## Driving conventions

- Run every recipe from `$REPO_ROOT` unless a step names a scratch directory.
- Keep quoted flags, paths, and agent commands literal.
- Pass absolute paths to fixture scripts in `--agent-cmd`, because the pilot runs the agent inside a temporary `tallies` repository.
- Direct all pilot `--out` paths and captured logs into `$EVIDENCE_DIR/<feature>/`.
- Create disposable git repositories for `scripts/kit.ts` inside `$SCRATCH_DIR`, never inside `$REPO_ROOT`.
- Delete `$SCRATCH_DIR`, which includes `$TMPDIR`, and any `--keep-workspaces` directories during cleanup, then unset `TMPDIR`. Keep `$EVIDENCE_DIR` intact.

## Proof and skip reporting

- Capture both the action and the resulting state, not only a final status line.
- Save the exact command, stdout, stderr, and exit code for every CLI step.
- Verify side effects alongside stdout. Check `report.json`, `<arm>.diff.patch`, workspace cleanup under `$HOME/.cache`, and generated files in scratch repositories.
- Record the feature ID and entry point alongside each artifact in `$EVIDENCE_DIR/summary.txt`.
- Report an unreachable path with the attempted command and the unmet precondition.
- Never report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It then uses four H2 sections in this exact order.

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with the CLI` starts with `Preconditions:` and uses labeled bullets that pair each user action with an exact command and observable result.
4. `Gotchas` lists traps that can waste or invalidate a verification run.

Keep internal implementation details out of the map. Name only user entry points, required preconditions, literal commands, and observable proof.

## Features

- [Paired pilot CLI](./paired-pilot.md) covers CLI validation, paired `actionable` and `generic` runs, environment isolation under `bun run pilot`, artifact output, and `--keep-workspaces`.
- [Pilot negative checks](./pilot-negatives.md) covers the hidden two-digit ordering failure, noop failure, docstring and sort failure, and protected-file tamper detection.
- [Language kits](./language-kits.md) covers `scripts/kit.ts` validation, idempotent installation for TypeScript, Python, and Rust, and the kit conformance suites.
