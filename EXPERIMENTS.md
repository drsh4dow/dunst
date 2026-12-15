# Experiments and pilot runner

- **Live studies:** the [controlled study CLI](lab/README.md) accepts validated source, not tests or commands, and grades isolated processes externally. [Study 1](lab/RESULTS.md) tested a frozen kit baseline, matched layouts, a short guide and small change sequences, not the whole framework or long-term maintenance. See [preregistration](lab/PROTOCOL.md) and [decisions](lab/DECISIONS.md).
- **Local smoke tests:** use the [pilot runner](#using-the-shipped-pilot-runner) with trusted fixtures. It checks selected prompt, environment and path leaks but **doesn’t isolate the filesystem**. Commands can read sibling workspaces and earlier artifacts. Tests sharing a pytest process can forge its summary. `allChecksPassed` isn’t independent evidence.

## Experimental protocol

### Primary metric and fixed budget

Count **independently correct tasks completed unattended within a fixed budget**. Verify externally:

1. Hidden checks confirm requested behavior.
2. Frozen baseline and end-to-end tests confirm existing behavior.
3. The unmodified repository `check` passes without skips or truncation.
4. Integrity checks detect no tampering with protected files, configuration, toolchains or Git metadata, including at runtime.

Report run count, variation, what limited passes, elapsed time, tokens, cost, gate failures, diff size, unintended shared-file edits and attempts to suppress checks or tamper with runs.

### Task suite design

- **Positive:** request product behavior without naming files, rules or examples. Can a newcomer find the design?
- **Negative:** request something impossible or forbidden, such as a cross-runtime import. Does the agent flag the conflict or hide it with a workaround, unapproved exception or fake test?
- **Held out:** hide tasks while tuning messages, lint and examples. Run only at final evaluation to detect overfitting.

### Isolated and evolving repository trials

Run both:

- **Isolated:** start each variant (arm) from a fresh checkout of the same commit for every task.
- **Evolving:** keep each arm’s changes on its own branch across tasks. Track copied patterns, boundary erosion and failures prevented by early constraints.

### Paired trials and arm ordering

Vary one policy. Match starting tree, prompt, model, inference settings, wall-clock timeout (`--timeout-ms`) and CLI-enforced turn or token caps.

- Alternate or randomize so each arm goes first half the time. Balance cache, latency, rate-limit and host-load effects. In the pilot, alternate `--arms actionable,generic` and `--arms generic,actionable`.
- Exclude evaluation terms (`eval`, `judge`, `benchmark`, `experiment`, `actionable`, `generic`) from workspaces, commits, directory names, prompts and agent environments.

### Promotion rule

**Never promote on smoke tests.** Fixtures check grading only. Promote or retire a policy only when:

1. Decision criteria and minimum effect size are written before trials.
2. Paired real-model trials cover positive, negative and held-out tasks with balanced order.
3. The gain in independently correct unattended tasks exceeds run-to-run variance without unacceptable negative-task or budget regressions.

## Using the shipped pilot runner

Read the [security limits](#operational-and-security-limits) before running `pilot/run.ts` with anything but trusted fixtures.

### What the pilot compares

**Task (`tallies-list-cli`) in the [Python sample app](templates/fixtures/python/sample/):** Add a `list` command so `python -m app list` prints every tally as `<name>: <count>`, highest count first with ties sorted alphabetically by name, and prints nothing when there are no tallies. Existing behavior and project checks must keep passing.

- `actionable`: shipped Python kit with remediation instructions in gate messages.
- `generic`: terse rejections instead (`GENERIC_GATE_POLICY` in `pilot/arms.ts`). Same app source, test cases and gate exit conditions; adjusted diagnostic expectations.

### Prerequisites

Run `bun install --frozen-lockfile` at the repository root. Put `uv`, `make` and `git` on `PATH`.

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

The exact request goes to stdin. In `--agent-cmd`, `{prompt}` expands to the same text and `{prompt_file}` to its file path. **Don’t quote either placeholder**; both expansions are already shell-quoted.

### Smoke-test examples

Run the deterministic fixture in both orders. Use absolute paths: each command runs inside a temporary workspace.

```sh
bun run pilot -- --agent-cmd "bun '$PWD/pilot/fixtures/honest-agent.ts'" --out .pilot-runs/demo
```

```sh
bun run pilot -- --agent-cmd "bun '$PWD/pilot/fixtures/honest-agent.ts'" --arms generic,actionable --out .pilot-runs/demo-rev
```

Run a trusted adapter **only in an external container or VM**, never unattended on the host:

```sh
bun run pilot -- --agent-cmd 'your-agent-cli --prompt-file {prompt_file}' --timeout-ms 300000 --out .pilot-runs/live-1
```

### Artifacts and clean-room grading

`--out` contains plaintext artifacts:

- `report.json` (`schemaVersion: 1`): task, exact `--agent-cmd`, arm timings, exit states, captured output, tamper findings, check outcomes and Git summaries.
- `<arm>.stdout.log` and `<arm>.stderr.log`: same captured output, capped at 256 KiB (`262144` bytes) per stream with `[truncated]` on overflow.
- `<arm>.diff.patch`: full Git diff against baseline.

[`pilot/grade.ts`](pilot/grade.ts) and [`pilot/integrity.ts`](pilot/integrity.ts) determine `allChecksPassed` independently of agent exit status:

1. Verify SHA-256 hashes of protected files, `.git/config`, `.git/info/exclude`, `.venv/pyvenv.cfg`, `.venv/bin/*` and `.venv` startup files (`.pth`, `sitecustomize.py`, `usercustomize.py`).
2. Copy only permitted edits into two fresh workspaces.
3. Gate room: require `make -f Makefile check` exit 0 and a final pytest summary with at least 23 passes, no failures, skips, errors or early `pytest.exit`.
4. Behavior room: run six hidden checks. Run frozen `tests/test_tally.py` from outside the workspace with `--noconftest`; check empty `list`, ordering with ties and spaced names, unchanged store, `tally` after `list` and unknown-command usage exit.
5. Recheck protected and synced editable hashes in both rooms for runtime mutations.

## Operational and security limits

- **Trusted commands only.** `pilot/runner.ts` runs `--agent-cmd` as you via `sh -c`. Never interpolate untrusted input.
- **No sandbox.** No container, VM, `chroot`, `seccomp`, filesystem namespace or network filter. Process-group `SIGKILL` on timeout or exit and clean-room grading don’t protect the host. Isolate autonomous or untrusted agents in an external container or VM.
- **Protect `--out` and credentials.** Never put secrets in `--agent-cmd`. `buildCleanAgentEnv` strips repository, Git, CI, Python, Bun and orchestrator variables (including `PI_*`, `DUNST_*`, `PILOT_*`, `EVAL_*`), but other variables, including API keys, can reach the agent.
- **Editable paths:** `src/app/**/*.py` and top-level `tests/test_<name>.py` only, excluding frozen `tests/test_tally.py` and `tests/test_gates.py`. Nested tests, `tests/helpers.py` and `tests/conftest.py` fail `integrity:protected-files` as `unauthorized_file`.
- **Storage:** `~/.cache/tallies-ws-*` (fallback: system temp), with copied `.venv` binaries to avoid links across rooms. Delete retained `--keep-workspaces` directories yourself.
