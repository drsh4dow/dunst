# Paired pilot CLI

Run a fixture agent in fresh `actionable` and `generic` Python repos. Check clean-room grades, logs, diffs and workspace lifetimes.

## Sub-features

- `pilot-help-and-validation`: help and invalid flags before workspace creation.
- `pilot-paired-pass`: both arms pass and clean up.
- `pilot-env-isolation`: host variables don't reach the agent.
- `pilot-keep-workspaces`: report and retain the agent repo.

## How to get to it (user POV)

`bun pilot/run.ts --agent-cmd <cmd> [options]` or `bun run pilot -- --agent-cmd <cmd> [options]`.

## Driving it with the CLI

Preconditions: [Doctor and capture](../SKILL.md). Follow the [pilot conventions](README.md).

```sh
out="$EVIDENCE_DIR/paired-pilot"
mkdir -p "$out"
agent="bun \"$REPO_ROOT/pilot/fixtures/correct-agent.ts\""
```

**Validation.** Help prints `--agent-cmd`, `--out`, `--timeout-ms`, `--arms` and `--keep-workspaces` with empty stderr. Invalid arms print `unknown arm "bogus"` and usage to stderr only.

```sh
capture help 0 bun pilot/run.ts --help
capture invalid 2 bun pilot/run.ts --agent-cmd true --arms bogus
```

**Both arms.** Expect `task tallies-list-cli`, `arms actionable, generic`, then `checks 8/8 passed` and `all checks passed true` per arm. The report path comes last.

```sh
capture both-arms 0 bun run pilot -- --agent-cmd "$agent" --out "$out/both-arms"
```

For each arm in `both-arms/report.json`, require `tamper.clean`, `allChecksPassed`, eight passing checks and `workspacePath: null`. Neither `$HOME/.cache` nor `$TMPDIR` may contain its `workspaceName`. Each `<arm>.diff.patch` must contain `read_tallies`.

**Isolation.** `env-check/actionable.stdout.log` must include `PATH=` but none of the four canary names, `npm_lifecycle` or the checkout path.

```sh
capture env-check 0 env PI_CANARY=1 DUNST_CANARY=1 MAKEFLAGS=-n PYTEST_ADDOPTS=--co \
	bun run pilot -- --agent-cmd 'env | sort' --arms actionable --out "$out/env-check"
```

**Retention.** Expect `actionable: workspace <path>` and the new command on disk.

```sh
capture kept 0 bun pilot/run.ts --agent-cmd "$agent" --arms actionable --keep-workspaces --out "$out/kept"
KEPT_WORKSPACE=$(awk '/^actionable: workspace / {sub(/^actionable: workspace /, ""); print}' "$out/kept.stdout.txt")
test -f "$KEPT_WORKSPACE/src/app/features/listing/_command.py"
```

## Gotchas

A retained workspace takes about 300 MB under `$HOME/.cache/tallies-ws-*` (fallback: `$TMPDIR`). Record the path for [cleanup](../SKILL.md#cleanup).
