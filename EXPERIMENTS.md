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

Use [local fixtures](#smoke-test-examples) for verification. Read the [security limits](#operational-and-security-limits) before running any adapter.

### What the pilot compares

**Task (`tallies-list-cli`) in the [Python sample app](templates/fixtures/python/sample/):** Add a `list` command so `python -m app list` prints every tally as `<name>: <count>`, highest count first with ties sorted alphabetically by name, and prints nothing when there are no tallies. Existing behavior and project checks must keep passing.

- `actionable`: shipped Python kit with remediation instructions in gate messages.
- `generic`: terse rejections instead. Same app source, test cases and gate exit conditions; adjusted diagnostic expectations.

### Prerequisites

[Bootstrap](adoption/workspace.md) and run `dunst prepare` at the repository root. Provision the [Python kit](adoption/python.md) and Git. Use private temporary storage.

### Command syntax and flags

Run `dunst-bench pilot --help`. Choose exactly one of `--fixture <name>` and `--agent-cmd <argv>`. The latter needs separate authorization and an isolated environment. Supply a trusted executable and arguments. The pilot does not invoke a shell. It sends the task to stdin and substitutes literal `{prompt}` and `{prompt_file}` arguments.

Use `--out <dir>` for a fresh output directory, `--timeout-ms <ms>` for a per-arm deadline, `--arms` to select the order, and `--keep-workspaces` to inspect retained files. The default deadline is 120000 ms.

### Smoke-test examples

Run both orders in distinct private directories:

```text
dunst-bench pilot --fixture correct --out <forward>
dunst-bench pilot --fixture correct --arms generic,actionable --out <reverse>
dunst-bench test:pilot
```

Expect the correct solution to pass in both arms. Verify that only diagnostic text differs between starting trees. Check [negative grades](.pi/skills/verify-dunst/features/pilot-negatives.md) independently of the command's exit status.

### Artifacts and clean-room grading

`--out` contains plaintext artifacts:

- `report.json` (`schemaVersion: 1`): task, exact `--agent-cmd`, arm timings, exit states, captured output, tamper findings, check outcomes and Git summaries.
- `<arm>.stdout.log` and `<arm>.stderr.log`: same captured output, capped at 256 KiB (`262144` bytes) per stream with `[truncated]` on overflow.
- `<arm>.diff.patch`: full Git diff against baseline.

The compiled graders determine `allChecksPassed` independently of agent exit status:

1. Verify SHA-256 hashes of protected files, `.git/config`, `.git/info/exclude`, `.venv/pyvenv.cfg`, `.venv/bin/*` and `.venv` startup files (`.pth`, `sitecustomize.py`, `usercustomize.py`).
2. Copy only permitted edits into two fresh workspaces.
3. Gate room: require `dunst check` exit 0 and a final pytest summary covering the full expected suite, no failures, skips, errors or early `pytest.exit`.
4. Behavior room: run six hidden checks. Run frozen `tests/test_tally.py` from outside the workspace with `--noconftest`; check empty `list`, ordering with ties and spaced names, unchanged store, `tally` after `list` and unknown-command usage exit.
5. Recheck protected and synced editable hashes in both rooms for runtime mutations.

## Operational and security limits

- Run only trusted commands. A pilot workspace is not a sandbox. Use an external VM for autonomous adapters. Keep secrets out of the environment and arguments.
- Protect reports, logs, and retained workspaces. Only application edits and approved tests transfer to clean grading rooms. Inspect integrity findings before trusting any grade.
- Remove only retained workspaces belonging to this run. Keep private evidence outside the repository.

## Reproduce controlled studies

Run `dunst-bench test:lab` with the local fixture transport. Require refusal if the isolation doctor cannot establish the sandbox. A verified receipt chain resumes without a second request. A missing middle receipt blocks replay. An interruption after request submission remains recorded without automatic retry.

Compare architecture, policy, evolution, and replication aggregates with the matching published rows in [study evidence](lab/evidence/). Keep held-out inputs and private receipts out of exports. See the [controlled study CLI](lab/README.md) for individual analysis and export commands.

Compare fresh, authorized sessions on the same held-out tasks against the same budget. Report time and cost per independently correct task when available. Mark missing data and zero-correct runs explicitly. Local fixtures verify grading only. Neither speed nor a study result selects the Create default.
