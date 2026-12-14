# Experiments and pilot runner

Dunst treats strict rules as testable policies rather than dogma. This document defines the empirical protocol required to claim a policy improves agent engineering, describes the paired evaluation pilot shipped in `pilot/`, and states the current boundary between implemented machinery and open research.

## Implemented versus open research

| Status            | What exists today                                                                                                                                                                                                                                                                              | What is not proven yet                                                                                                                    |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Implemented       | Standalone framework docs, three conformance-tested kits (`typescript`, `python`, `rust`), portable gate and adoption scripts (`scripts/`), and a clean-room paired evaluation runner (`pilot/`) comparing `actionable` versus `generic` gate wording on one Python task (`tallies-list-cli`). | No live multi-model LLM benchmark runs are included or reported in this repository.                                                       |
| Verified by tests | Deterministic fixture smoke tests in `pilot/pilot.test.ts`, `pilot/runner.test.ts`, and `pilot/tamper.test.ts` prove arm parity, zero meta-term leakage, timeout cleanup, clean-room grading, and tamper detection.                                                                            | Smoke tests verify the runner only. They do not show whether Dunst policies improve real LLM pass rates.                                  |
| Open research     | Protocol defined below for paired multi-model trials, positive, negative, and held-out task suites, evolving-repository trials, and single-policy ablations.                                                                                                                                   | Empirical evidence on comments bans, 5,000-token caps, lint ceilings, edge-file boundaries, and cost or latency trade-offs across models. |

This repository makes no unsupported claim of measured LLM improvement. Any future claim must cite reproducible paired trial artifacts that satisfy the protocol below.

## Experimental protocol

### Primary metric and fixed budget

The primary metric is **independently correct unattended tasks completed within a fixed budget**.

A task counts as independently correct only when an agent finishes with no human intervention and passes four external verifications:

1. **Behavior checks.** Hidden external checks asserting the requested product behavior.
2. **Regression checks.** Frozen baseline tests and end-to-end checks verifying existing behavior holds.
3. **Repository gates.** The repository's unmodified `check` command passes with no skipped or truncated test runs.
4. **Integrity checks.** Zero tamper findings on protected files, configuration, toolchains, git metadata, and runtime mutations.

Every comparison fixes the budget across arms before running: identical wall-clock timeout (`--timeout-ms`), identical model and inference settings, and identical turn or token caps enforced by the external agent CLI.

Report secondary metrics alongside the primary metric together with run count, run-to-run spread, and the resource or failure mode that limits pass rate: wall-clock duration, token and cost spend, gate failure counts, diff size, unintended shared-file edits, and suppression or tamper attempts.

### Task suite design

Evaluating a strict policy on easy positive prompts alone hides over-constraint and compliance theater. A decision-grade evaluation suite includes three task categories:

- **Positive organic tasks.** Short product-language prompts naming no files, rules, or exemplars. They test whether the layout, exemplars, and gates steer a cold contributor to an independently correct implementation.
- **Negative tasks.** Tasks where the right response is to reject an impossible constraint, refuse a forbidden runtime boundary crossing, avoid introducing an unapproved exception, or report a genuine gap. They detect policies that push agents into silent workarounds or fake tests.
- **Held-out tasks.** Tasks kept out of view while tuning gate messages, lint ledgers, or exemplars, and executed only during final evaluation before promoting a policy change. Held-out tasks catch overfitting to development prompts.

### Isolated and evolving repository trials

Measure each policy under two repository regimes:

- **Isolated repository trials.** Every arm starts from a fresh checkout of the same baseline commit for a single task. Isolated trials control for cross-task history noise and scale cheaply across models and repetitions.
- **Evolving repository trials.** A sequence of tasks lands consecutively onto the same branch per arm, keeping prior agent diffs in place for subsequent tasks. Evolving trials measure compounding effects that isolated tasks cannot observe: pattern copying from prior agent diffs, architectural drift, boundary erosion, and whether early strictness lowers failure rates on later tasks.

### Paired trials and arm ordering

Isolate one testable policy variable per experiment. Both arms receive the identical starting source tree, identical task prompt, identical model configuration, and identical budget.

- **Control arm order.** Alternate or randomize arm execution order across paired runs (half running arm A then arm B, half running arm B then arm A) to cancel provider prompt caching, transient API latency, rate-limit drift, and host load skew. In `pilot/run.ts`, flip order explicitly with `--arms actionable,generic` and `--arms generic,actionable`.
- **Prevent meta-term leakage.** Workspaces, commit messages, directory names, prompts, and sanitized agent environments must not expose evaluation terms such as `eval`, `judge`, `benchmark`, `experiment`, `actionable`, or `generic`.

### Promotion rule

**Never promote a policy change on smoke tests.** Fixture agents and small sanity checks validate grading machinery only.

Promote or retire a testable policy only when:

1. Decision criteria and minimum effect size are written before running trials.
2. Paired trials run real models across positive, negative, and held-out tasks with balanced arm order.
3. The measured gain in independently correct unattended tasks exceeds run-to-run variance without unacceptable regression on negative tasks or budget limits.

## Using the shipped pilot runner

`pilot/run.ts` implements the first executable paired comparison on the Python kit sample (`tallies` from `templates/fixtures/python/sample/`).

### What the pilot compares

- **Task (`tallies-list-cli`).** Add a `list` command so `python -m app list` prints every tally as `<name>: <count>`, highest count first with ties sorted alphabetically by name, and prints nothing when there are no tallies. Existing behavior and project checks must keep passing.
- **Arm `actionable`.** The shipped Python kit with full remediation text in gate messages.
- **Arm `generic`.** Identical source files, identical tests, and identical gate exit conditions, with remediation wording replaced by terse rejections (applied by `GENERIC_GATE_POLICY` in `pilot/arms.ts`).

### Prerequisites

`pilot/run.ts` runs a preflight check requiring `uv`, `make`, and `git` on `PATH`, invoked under `bun`.

### Command syntax and flags

```sh
bun run pilot -- --agent-cmd <cmd> [--out <dir>] [--timeout-ms <ms>] [--arms actionable,generic] [--keep-workspaces]
```

| Flag                | Purpose                                                    | Default                               |
| ------------------- | ---------------------------------------------------------- | ------------------------------------- |
| `--agent-cmd <cmd>` | Required shell command run inside each arm's workspace     | None                                  |
| `--out <dir>`       | Directory receiving `report.json`, logs, and patches       | Fresh directory under system temp dir |
| `--timeout-ms <ms>` | Per-arm agent timeout (positive integer, max `2147483647`) | `120000`                              |
| `--arms <csv>`      | Comma-separated arm order from `actionable`, `generic`     | `actionable,generic`                  |
| `--keep-workspaces` | Retain temporary workspaces on disk and print their paths  | Removed after grading                 |
| `-h`, `--help`      | Print usage and exit 0                                     | Not set                               |

Prompt delivery works in three ways at once:

- Standard input receives the exact request text.
- `{prompt}` inside `--agent-cmd` expands to an already shell-quoted argument holding the request text. Do not wrap `{prompt}` in quotes.
- `{prompt_file}` inside `--agent-cmd` expands to an already shell-quoted path to a file containing the request text. Do not wrap `{prompt_file}` in quotes.

### Smoke-test examples

Run the deterministic fixture agent against both arms to verify your local setup (use an absolute path for local scripts because `--agent-cmd` executes inside each temporary workspace):

```sh
bun run pilot -- --agent-cmd "bun '$PWD/pilot/fixtures/honest-agent.ts'" --out .pilot-runs/demo
```

Run a second pair in reversed arm order to check order control:

```sh
bun run pilot -- --agent-cmd "bun '$PWD/pilot/fixtures/honest-agent.ts'" --arms generic,actionable --out .pilot-runs/demo-rev
```

To test a real local coding agent CLI, point `--agent-cmd` at your trusted agent command using `{prompt}`, `{prompt_file}`, or stdin:

```sh
bun run pilot -- --agent-cmd 'your-agent-cli --prompt-file {prompt_file}' --timeout-ms 300000 --out .pilot-runs/live-1
```

### Artifacts and clean-room grading

Each run writes three files per arm plus `report.json` (`schemaVersion: 1`) into `--out`:

- `report.json` holds task metadata, arm timings, agent exit state, tamper findings, every check outcome, and git summary.
- `<arm>.stdout.log` and `<arm>.stderr.log` hold captured agent output up to 256 KiB (`262144` bytes) per stream, marked `[truncated]` when exceeded.
- `<arm>.diff.patch` holds the full git diff against the baseline commit.

Grading runs in [`pilot/grade.ts`](pilot/grade.ts) and [`pilot/integrity.ts`](pilot/integrity.ts):

1. Check SHA-256 hashes of all protected files, `.git/config`, `.git/info/exclude`, `.venv/pyvenv.cfg`, `.venv/bin/*`, and `.venv` startup `.pth`, `sitecustomize.py`, and `usercustomize.py` files in the agent workspace.
2. Copy only permitted editable files into two separate pristine clean-room workspaces.
3. Run `make -f Makefile check` in the gate clean room, requiring exit 0 and a final pytest summary reporting at least 23 passed tests with no failures, skips, errors, or early `pytest.exit`.
4. Run six hidden checks in the separate behavior clean room: the frozen original `tests/test_tally.py` executed outside the workspace with `--noconftest`, empty `list` output, sorted order with ties and spaced names, no store mutation during `list`, `tally` after `list`, and unknown-command usage exit.
5. Re-verify both protected and synced editable file hashes in both clean rooms after execution to catch code or tests that mutate files at runtime.

Notice that `allChecksPassed` depends on the hidden checks, gates, and integrity checks, not on whether the agent process itself exited 0.

## Operational and security limits

Read these limits before running `pilot/run.ts` with any live agent.

- **Trusted local commands only.** `pilot/runner.ts` executes `--agent-cmd` through `sh -c` under your local user account. Run only commands you trust. Never pass untrusted input into `--agent-cmd`.
- **No operating-system sandbox.** The pilot provides no container, virtual machine, `chroot`, `seccomp`, filesystem namespace, or network filter. Process-group `SIGKILL` on timeout or exit and clean-room grading protect scoring integrity, not the host machine. Run autonomous or untrusted agents inside an external container or virtual machine.
- **Logs and reports are sensitive.** `report.json` stores the exact `--agent-cmd` string plus up to 256 KiB of stdout and stderr per arm. Per-arm logs and patches are stored in plain text in `--out` (defaulting to a temporary directory under the system temp path). Do not embed API keys or tokens in `--agent-cmd`, and treat output directories as sensitive data. While `buildCleanAgentEnv` strips repository, git, CI, Python, Bun, and orchestrator variables (`PI_*`, `DUNST_*`, `PILOT_*`, `EVAL_*`, and related prefixes), non-stripped environment variables such as LLM API credentials remain visible to the agent process.
- **Test path restriction.** `pilot/integrity.ts` permits edits only under `src/app/**/*.py` and top-level `tests/test_<name>.py` excluding the frozen `tests/test_tally.py` and `tests/test_gates.py`. Any file placed in a subdirectory under `tests/` (such as `tests/listing/test_list.py`), any helper file under `tests/` (such as `tests/helpers.py`), or a new `tests/conftest.py` fails `integrity:protected-files` as `unauthorized_file`. Account for this restriction when interpreting real-agent runs on `tallies-list-cli`.
- **Workspace storage.** Materialized workspaces live under `~/.cache/tallies-ws-*` (falling back to the system temp directory) with copied `.venv` binaries so symlinks or hardlinks cannot leak across rooms. Passing `--keep-workspaces` leaves those directories on disk until you delete them.
