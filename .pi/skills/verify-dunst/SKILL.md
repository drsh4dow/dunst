---
name: verify-dunst
metadata:
   internal: true
description: Verify native Dunst builds, proofs, worktrees, migration, standalone skills and kits, Alchemy, the paired pilot, controlled studies, and execution traces.
---

# Verify Dunst

For the requested journey, read the [verification map](features/README.md).

## Setup

1. Record `git rev-parse HEAD` and `git status --short`. Use an isolated copy and a private run directory outside the checkout. Give each worktree a separate writable cache, output directory, and `TMPDIR`. Keep evidence apart from temporary work.
2. For bootstrap, read [workspace setup](../../../adoption/workspace.md#bootstrap-without-dunst). Build from the locked workspace. Check the independently reviewed source digest, version, Git pin, and skill identity. Select the absolute binary via `PATH` and `DUNST_BIN`. Set `BLOOD_NO_VERDICT_CACHE=1`.
3. At the repository root run `dunst prepare` and `dunst verify-workspace`. Compare the plan with native discovery and reviewed inventory. Stop on missing prerequisites. A missing provider or dependency is a blocker, never a pass.
4. Use local fixtures only. Do not deploy, contact a model, expose private artifacts, or start new agent sessions without separate authorization.

## Evidence and cleanup

For each recipe record the revision, pins, working directory, exact arguments, both streams, status, receipts, and observable effects. Compare the control with the intended failure, including its diagnostic. Distinguish a failed grade from a failed command. Record each unrun case and blocker.

Stop only children from this run. Verify that timed-out and cancelled tasks left no descendants. Check retained workspace ownership before cleanup. Keep reports and traces private. Never delete a user's project, data, or unrelated worktrees.
