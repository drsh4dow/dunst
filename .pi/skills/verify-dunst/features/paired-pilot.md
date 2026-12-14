# Paired pilot CLI

The paired pilot CLI runs an external agent command inside fresh `actionable` and `generic` Python tallies repositories, grades each result in clean rooms, writes `report.json` with per-arm logs and diffs, and removes temporary workspaces unless told to keep them.

## Sub-features

- `pilot-help-and-validation` prints usage on `--help` with exit code `0` and rejects invalid flags with exit code `2` before creating workspaces.
- `pilot-paired-pass` runs a valid agent across both `actionable` and `generic` arms, passes all 8 checks in each arm, writes per-arm artifacts, and deletes temporary workspaces.
- `pilot-env-isolation` strips host repository, CI, npm, and Python tool environment variables when invoked through `bun run pilot`.
- `pilot-keep-workspaces` preserves the materialized arm repository when `--keep-workspaces` is set and prints its path.

## How to get to it (user POV)

- Run `bun pilot/run.ts --agent-cmd <cmd> [options]` from the repository root.
- Run `bun run pilot -- --agent-cmd <cmd> [options]` from the repository root.

## Driving it with the CLI

Preconditions:

- `REPO_ROOT`, `EVIDENCE_DIR`, `SCRATCH_DIR`, and `TMPDIR` are set per [SKILL.md](../SKILL.md), outside `$REPO_ROOT`.
- Doctor reports `pilot_bins=ok` and `doctor=ok`.
- Run `mkdir -p "$EVIDENCE_DIR/paired-pilot"`.

- **Help output.** Request CLI usage. Run `bun pilot/run.ts --help >"$EVIDENCE_DIR/paired-pilot/help.stdout.txt" 2>"$EVIDENCE_DIR/paired-pilot/help.stderr.txt"`. Exit code is `0`, stderr is empty, and stdout lists `--agent-cmd`, `--out`, `--timeout-ms`, `--arms`, and `--keep-workspaces`.
- **Invalid flag rejection.** Pass an invalid `--arms` value. Run `rc=0; bun pilot/run.ts --agent-cmd true --arms bogus >"$EVIDENCE_DIR/paired-pilot/invalid.stdout.txt" 2>"$EVIDENCE_DIR/paired-pilot/invalid.stderr.txt" || rc=$?; echo "$rc" >"$EVIDENCE_DIR/paired-pilot/invalid.exit"`. Exit code is `2`, stdout is empty, and stderr names `unknown arm "bogus"` followed by usage text.
- **Paired positive drive.** Run the passing fixture agent on both arms through `bun run pilot`. Run `bun run pilot -- --agent-cmd "bun \"$REPO_ROOT/pilot/fixtures/correct-agent.ts\"" --out "$EVIDENCE_DIR/paired-pilot/both-arms" >"$EVIDENCE_DIR/paired-pilot/both-arms.stdout.txt" 2>"$EVIDENCE_DIR/paired-pilot/both-arms.stderr.txt"`. Exit code is `0`, stdout reports `task tallies-list-cli`, `arms actionable, generic`, `checks 8/8 passed`, and `all checks passed true` for both arms, and ends with the `report.json` path.
- **Verify report and cleanup side effects.** Inspect the generated JSON report, diff patches, and temp roots. Run ``bun -e 'import { existsSync, readFileSync } from "node:fs"; import { homedir, tmpdir } from "node:os"; import { join } from "node:path"; const dir = process.argv[1]; const r = JSON.parse(readFileSync(join(dir, "report.json"), "utf8")); for (const arm of r.arms) { if (!arm.tamper.clean || !arm.allChecksPassed || arm.checks.length !== 8) throw new Error(arm.arm); if (arm.workspacePath !== null) throw new Error("workspacePath not null"); if (existsSync(join(homedir(), ".cache", arm.workspaceName)) || existsSync(join(tmpdir(), arm.workspaceName))) throw new Error("workspace leaked"); if (!readFileSync(join(dir, `${arm.arm}.diff.patch`), "utf8").includes("read_tallies")) throw new Error("missing diff"); } console.log("paired_pass_verified=ok", r.arms.map((a) => a.arm).join(","));' "$EVIDENCE_DIR/paired-pilot/both-arms"``. Output prints `paired_pass_verified=ok actionable,generic`, and both `actionable.diff.patch` and `generic.diff.patch` contain `read_tallies`.
- **Environment isolation via package script.** Inject canary host variables and inspect what the agent sees. Run `PI_CANARY=1 DUNST_CANARY=1 MAKEFLAGS=-n PYTEST_ADDOPTS=--co bun run pilot -- --agent-cmd "env | sort" --arms actionable --out "$EVIDENCE_DIR/paired-pilot/env-check" >"$EVIDENCE_DIR/paired-pilot/env-check.stdout.txt" 2>"$EVIDENCE_DIR/paired-pilot/env-check.stderr.txt"`. Exit code is `0`, and `$EVIDENCE_DIR/paired-pilot/env-check/actionable.stdout.log` contains `PATH=` and contains none of `PI_CANARY`, `DUNST_CANARY`, `MAKEFLAGS`, `PYTEST_ADDOPTS`, `npm_lifecycle`, or `$REPO_ROOT`.
- **Keep workspace flag.** Run one arm with `--keep-workspaces` and inspect the retained repository. Run `bun pilot/run.ts --agent-cmd "bun \"$REPO_ROOT/pilot/fixtures/correct-agent.ts\"" --arms actionable --keep-workspaces --out "$EVIDENCE_DIR/paired-pilot/kept" >"$EVIDENCE_DIR/paired-pilot/kept.stdout.txt" 2>"$EVIDENCE_DIR/paired-pilot/kept.stderr.txt" && KEPT_WORKSPACE=$(sed -n 's/^actionable: workspace //p' "$EVIDENCE_DIR/paired-pilot/kept.stdout.txt") && test -f "$KEPT_WORKSPACE/src/app/features/listing/_command.py"`. Exit code is `0`, stdout prints `actionable: workspace <path>`, and `<path>/src/app/features/listing/_command.py` exists on disk. Delete `$(dirname "$KEPT_WORKSPACE")` in cleanup.
- **Proof.** Confirm `$EVIDENCE_DIR/paired-pilot/both-arms/report.json`, `actionable.diff.patch`, `generic.diff.patch`, `env-check/actionable.stdout.log`, and `help.stdout.txt` all exist and stay intact after cleanup.

## Gotchas

- The runner executes `--agent-cmd` with the materialized `tallies` repository as its working directory, so relative paths to `pilot/fixtures/*.ts` fail unless anchored with `$REPO_ROOT`.
- Do not add shell quotes around `{prompt}` or `{prompt_file}` inside `--agent-cmd`. The runner expands both placeholders as single-quoted arguments.
- Default pilot runs create temporary workspaces under `$HOME/.cache/tallies-ws-*` and fall back to `$TMPDIR` only if `$HOME/.cache` cannot be created.
- Running with `--keep-workspaces` leaves a directory of roughly 300 MB under `$HOME/.cache/tallies-ws-*`. Record its path and delete its parent directory in cleanup.
- Keep `--out` under `$EVIDENCE_DIR` during verification runs so proof stays outside `$REPO_ROOT`. Writing `--out` to a non-gitignored path inside the checkout pollutes `git status` and can fail `bun run check`, while the gitignored `.pilot-runs/` path in `README.md` stays ignored by git.
