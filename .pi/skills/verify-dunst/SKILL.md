---
name: verify-dunst
metadata:
   internal: true
description: "Verify Dunst CLI workflows end to end: run the paired pilot CLI, test hidden ordering and tamper negatives, or install and check the TypeScript, Python, and Rust kits."
---

# Verify Dunst

Run the real Dunst command line tools from a clean shell, verify behavior and side effects, and save proof outside the repository checkout. Read [the feature map](./features/README.md) before driving a feature.

## Launch

Dunst has short-lived command line tools and no background server. Prepare the checkout once, then create a unique private run directory under `${XDG_CACHE_HOME:-$HOME/.cache}/dunst-verify`, outside the checkout. Export `TMPDIR` under `$SCRATCH_DIR` so tests and temporary repositories stay off quota-limited `/tmp` while `$EVIDENCE_DIR` stays intact across cleanup.

```sh
REPO_ROOT=$(git rev-parse --show-toplevel)
RUN_ID=$(date -u +%Y%m%dT%H%M%SZ)-$$
VERIFY_BASE="${XDG_CACHE_HOME:-$HOME/.cache}/dunst-verify"
mkdir -p "$VERIFY_BASE"
chmod 700 "$VERIFY_BASE"
RUN_DIR=$(mktemp -d "$VERIFY_BASE/$RUN_ID-XXXXXX")
EVIDENCE_DIR="$RUN_DIR/evidence"
SCRATCH_DIR="$RUN_DIR/scratch"
TMPDIR="$SCRATCH_DIR/tmp"
export REPO_ROOT RUN_ID RUN_DIR EVIDENCE_DIR SCRATCH_DIR TMPDIR
mkdir -p "$EVIDENCE_DIR" "$SCRATCH_DIR" "$TMPDIR"
cd "$REPO_ROOT"
bun install --frozen-lockfile
```

The checkout is ready when `bun install --frozen-lockfile` exits `0` and the Doctor check below passes.

Two pilot runs can execute concurrently when each run uses a distinct `RUN_DIR` and `--out` path. Do not run two `bun run test:kits:rust` commands with the same `TMPDIR` because `templates/rust.test.ts` shares `$TMPDIR/dunstify-rust-kit`, falling back to `/tmp/dunstify-rust-kit` when `TMPDIR` is unset.

See [Cleanup](#cleanup) after every run, including failed runs.

## Doctor

Run this read-only check before driving any feature, or whenever output looks unexpected.

```sh
sh -eu <<'EOF'
REPO_ROOT=$(git rev-parse --show-toplevel)
cd "$REPO_ROOT"
echo "repo=$REPO_ROOT head=$(git rev-parse --short HEAD)"
test -f package.json && test -f pilot/run.ts && test -f scripts/kit.ts
test -x node_modules/.bin/oxfmt
for bin in bun uv make git; do
	command -v "$bin" >/dev/null || { echo "missing required binary: $bin" >&2; exit 1; }
done
echo "pilot_bins=ok"
for bin in node just rustc cargo cargo-deny cargo-machete; do
	if command -v "$bin" >/dev/null 2>&1; then
		echo "kit_bin_$bin=ok"
	else
		echo "kit_bin_$bin=missing"
	fi
done
bun pilot/run.ts --help | grep -q "usage: bun pilot/run.ts"
echo "pilot_cli=ok"
for dir in "$EVIDENCE_DIR" "$SCRATCH_DIR" "$TMPDIR"; do
	test -d "$dir" || { echo "missing verification dir: $dir" >&2; exit 1; }
	case "$dir" in
		"$REPO_ROOT" | "$REPO_ROOT"/*) echo "verification dir must live outside $REPO_ROOT: $dir" >&2; exit 1 ;;
	esac
done
echo "doctor=ok"
EOF
```

All four pilot binaries (`bun`, `uv`, `make`, `git`), `node_modules/.bin/oxfmt`, `pilot_cli=ok`, and `doctor=ok` must pass before running pilot checks. Missing optional `kit_bin_*` tools block only the matching language kit conformance suite.

## Drive

Read [features/README.md](./features/README.md) first, then follow the matching feature recipe.

- [Paired pilot CLI](./features/paired-pilot.md) drives `bun pilot/run.ts` and `bun run pilot` with CLI validation, paired positive runs, environment isolation, and `--keep-workspaces`.
- [Pilot negative checks](./features/pilot-negatives.md) drives the hidden two-digit count ordering negative, noop negative, docstring failure, and protected-file tamper detection.
- [Language kits](./features/language-kits.md) drives `bun scripts/kit.ts` installation and idempotency on disposable git repositories and runs the TypeScript, Python, and Rust kit conformance suites.

Run every command from `$REPO_ROOT` with quoted paths and flags unchanged. Capture stdout, stderr, and the exit code for every command into `$EVIDENCE_DIR/<feature>/`.

## Evidence

Store all verification proof under `$EVIDENCE_DIR`, outside `$REPO_ROOT`.

- Exercise the real command line entry points (`bun pilot/run.ts`, `bun run pilot --`, `bun scripts/kit.ts`, and `bun run test:kits*`), not internal module helpers.
- Record each command, its stdout, its stderr, and its exit code.
- Inspect side effects alongside stdout. Confirm `report.json` check outcomes by check ID, read `<arm>.diff.patch`, and confirm `$HOME/.cache/<workspaceName>` does not remain after a default pilot run.
- Record the feature ID, entry point, commit SHA, and pass or skip status in `$EVIDENCE_DIR/summary.txt`.
- Report an unreachable path with the attempted command and its unmet precondition. Never report a skipped entry point as verified through another command.

## Cleanup

Remove disposable repositories, test temp files under `$TMPDIR`, and any explicitly kept pilot workspaces after every run, including failed runs.

```sh
rm -rf "$SCRATCH_DIR"
unset TMPDIR
```

If a step used `--keep-workspaces`, delete the parent directory of each printed workspace path (`rm -rf "$(dirname "$KEPT_WORKSPACE")"`). Stop only child PIDs that this run started, never by process name.

Keep `$EVIDENCE_DIR` intact. Confirm proof files still exist after cleanup.

```sh
ls -la "$EVIDENCE_DIR"
```

## Helpers

This skill ships no helper scripts and adds no runtime dependency. Run all recipes directly with POSIX `sh`, `git`, and `bun`.
