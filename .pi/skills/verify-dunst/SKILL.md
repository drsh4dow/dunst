---
name: verify-dunst
metadata:
   internal: true
description: "Verify Dunst CLI workflows end to end: run the paired pilot, test hidden ordering and tamper negatives, or install and check the TypeScript, Python and Rust kits."
---

# Verify Dunst

Use the real CLI in a clean shell. Pick a [recipe](features/README.md), run setup and Doctor, then run the recipe in the same shell. [Clean up](#cleanup) even on failure.

## Launch

Use a private directory per run outside the checkout. Keep temporary repos off quota-limited `/tmp`.

```sh
REPO_ROOT=$(git rev-parse --show-toplevel)
VERIFY_BASE="${XDG_CACHE_HOME:-$HOME/.cache}/dunst-verify"
mkdir -p "$VERIFY_BASE" && chmod 700 "$VERIFY_BASE"
RUN_DIR=$(mktemp -d "$VERIFY_BASE/run-XXXXXX") || exit 1
EVIDENCE_DIR="$RUN_DIR/evidence"
SCRATCH_DIR="$RUN_DIR/scratch"
TMPDIR="$SCRATCH_DIR/tmp"
export REPO_ROOT RUN_DIR EVIDENCE_DIR SCRATCH_DIR TMPDIR
mkdir -p "$EVIDENCE_DIR" "$TMPDIR"
cd "$REPO_ROOT" || exit 1
if [ -f .git ]; then
	sh scripts/prepare.sh --offline || exit 1
else
	sh scripts/prepare.sh || exit 1
fi
. ./.dunst/env.sh
```

## Doctor

Require a successful install and `doctor=ok`. Missing `kit_bin_*` tools block only the affected kit.

```sh
sh -eu <<'EOF'
echo "repo=$REPO_ROOT head=$(git rev-parse --short HEAD)"
test -f package.json
test -f pilot/run.ts
test -f scripts/kit.ts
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
		"$REPO_ROOT" | "$REPO_ROOT"/*) echo "verification dir inside checkout: $dir" >&2; exit 1 ;;
	esac
done
echo "doctor=ok"
EOF
```

## Evidence

Run from `$REPO_ROOT`. Each recipe sets `out`. Capture the command (one argument per line), both streams and exit status. `capture` fails on an unexpected status; inspect the files before continuing.

```sh
capture() {
	log="$out/$1"
	expected=$2
	shift 2
	printf '%s\n' "$@" >"$log.args"
	rc=0
	"$@" >"$log.stdout.txt" 2>"$log.stderr.txt" || rc=$?
	printf '%s\n' "$rc" >"$log.exit"
	test "$rc" = "$expected"
}
```

Record each feature ID, entry point, commit SHA, evidence path and result in `$EVIDENCE_DIR/summary.txt`. For skips, give the attempted command and missing precondition. One entry point can't verify another.

## Cleanup

Stop only child PIDs you started. For `--keep-workspaces`, verify each printed path belongs to this run and ends in `tallies-ws-*/tallies`. Remove only that workspace's `tallies-ws-*` parent. Delete scratch data and confirm the logs and reports survived:

```sh
rm -rf "${SCRATCH_DIR:?}"
unset TMPDIR
ls -R "$EVIDENCE_DIR"
```
