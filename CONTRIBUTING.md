# Working on Dunst

## Check a change

[Bootstrap the native CLI](adoption/workspace.md#bootstrap-without-dunst) without an installed Dunst. In the repository root run:

```text
dunst prepare
dunst verify-workspace
dunst dev
dunst gates
dunst check
dunst check:cold
```

Use private `TMPDIR` storage outside the checkout. Set `BLOOD_NO_VERDICT_CACHE=1` for proofs and cold checks. [Prove coverage](adoption/workspace.md#prove-coverage) against native discovery before interpreting the result. Separate CI suites count even when the local check passes.

Keep Dunst tools in `tools/dunst/`. Use the same [workspace boundaries](SPECIFICATION.md#blood) as the inventory example. Generate the registry with `dunst registry` and check drift with `dunst registry --check`. Keep policy, fixtures for Dunst tools, and tests for those tools in compiled Blood. Leave application code and its tests in their own language.

## Provision CI

GitHub-hosted Ubuntu 24.04 runs `check / native-cli`, `kit-conformance / blood-kit`, and `alchemy / verify`. Blood's pinned setup actions install LLVM 23 and Blood 0.0.19. The Linux x86-64 release archive has SHA-256 `1ed9c1a22f26a5de04901a0cd2ac4e5dc86fc74dc1151231d30cc01f88a1b9c8`. The hosted jobs fetch locked packages into a fresh cache.

Two more jobs must pass: `check / verify` runs the full cold check and `kit-conformance / verify` runs all four kits and cache fixtures. Without matching runners they stay queued. Hosted results alone do not cover these jobs.

1. Prepare a disposable Linux x86-64 VM with [the offline Blood cache and analysis inputs](adoption/workspace.md#provision-the-repository-suites). Set absolute paths for `XDG_CACHE_HOME`, `UV_CACHE_DIR`, and `DUNST_ANALYSIS_TOOLS` in the runner environment. Keep writable copies private to each VM.
2. Provision the [TypeScript](templates/typescript/CODING_STANDARDS.md), [Python](templates/python/CODING_STANDARDS.md), and [Rust](templates/rust/CODING_STANDARDS.md) toolchains and caches. Run `dunst prepare` in each sample before testing offline. Include [Alchemy's Node and pnpm pins](adoption/alchemy.md#run-the-reference).
3. Check [study isolation](.pi/skills/verify-dunst/features/studies.md) as the runner user. Require `dunst lab doctor` to pass with the user systemd bus, cgroups, bubblewrap, prlimit, and tmpfs.
4. Have a repository administrator register a [single-job runner](https://docs.github.com/actions/reference/runners/self-hosted-runners#ephemeral-runners-for-autoscaling) with `--ephemeral` and custom labels `ephemeral,blood-0.0.19`. Keep the default `self-hosted,Linux,X64` labels. Isolate PR jobs from credentials, internal networks, and other jobs. Destroy the VM after one job and supply a fresh VM for the next.
5. Confirm both jobs ran for the reviewed revision. If a run expired, rerun it after provisioning.

## Update the skills

Edit the source docs, `adoption/`, `templates/`, or skill instructions. Never edit generated `framework/` trees. After CLI changes review the complete locked source, root and member manifests, and generated registry against the prior pin. Compare the computed digest with the independently reviewed `distribution.tsv`. Update the digest only for approved changes. Keep CLI version, Git pin, and skill `VERSION` distinct.

Run `dunst build:skills` twice. Require byte-identical output on the second build. Run `dunst build:skills --check` and `dunst test:scripts`. Check each skill independently outside the checkout. Include generated files with the matching sources.

## Run acceptance

Use the [verification map](.pi/skills/verify-dunst/features/README.md) for setup, controls, and expected refusals. Record the revision, exact arguments, pins, work performed, status, outputs, and side effects.

- `dunst test:scripts`: installation, stale copies, rollback, surveys, and behavior pins.
- `dunst test:kits`: [four independent kits](DISTRIBUTION.md#apply-a-kit). Check [standalone Alchemy](adoption/alchemy.md#run-the-reference) separately.
- `dunst test:cache`: isolated worktree and invalidation fixtures only. Production checks always run fresh.
- `dunst test:pilot`: [paired grading](EXPERIMENTS.md#smoke-test-examples).
- `dunst test:lab`: isolation, fixture transport, receipt replay, and [published decisions](lab/README.md).
- `dunst audit`: match the reviewed [execution inventory and process traces](.pi/skills/verify-dunst/features/audit.md).

## Compare equivalent work

Before a comparison, reserve a new private output directory path. Run `dunst test:performance <new-directory>` for Alchemy. Compare raw logs with receipts. Keep preparation, cold compilation, and application work separate. For each workflow alternate at least five matched pairs on the same host with identical inputs, pins, and cache conditions. Use the old workflow as the reference or invoke the underlying tools directly for new work.

Run `dunst performance compare <rows.jsonl>` on matched observations. Reject missing work, errors, or a wall-time range above 25% of either arm's own median. Overlapping ranges support no speed claim. Report medians, ranges, task counts, and CPU, memory, or I/O limits. The warm goals are under 3 seconds for dev, 10 for gates, and 30 for reference checks. Never trade coverage for a budget.
