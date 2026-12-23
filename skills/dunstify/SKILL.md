---
name: dunstify
description: Create, migrate or maintain a Dunst repository on explicit request.
disable-model-invocation: true
---

# Dunstify

Use only on explicit request. Preserve observable behavior unless the user approves a change.

Choose one workflow. Ask if the goal is unclear.

- [Create](create.md) a new or empty repository.
- [Migrate](migrate.md) existing code to Dunst for the first time.
- [Maintain](maintain.md) a repository that already uses Dunst.

Create and Migrate end with working examples, passing checks and no baseline.

## Who runs what

The project's own tools format, lint, type-check, test and build it. `dunst lint` checks only the architecture rules, as one step of the project's check command. `dunst init` copies a kit and `dunst prepare` installs the locked dependencies. Run `dunst help advanced` for the migration commands used here.

## Set up

1. Installing this skill grants no project permissions. For Migrate and Maintain, keep the language, stack and package manager, and keep Turbo if the project has it.
2. Install the `dunst` skill beside this one. Its [rules](../dunst/rules.md) define the terms and requirements. Stop if it is missing.
3. Put the [dunst binary](https://github.com/drsh4dow/dunst#install) on `PATH`, outside the project. It needs Linux x86-64.
4. Create a private state folder outside every worktree. In `facts.md` record its path, `$SKILL` (this skill's absolute path), `$RULES` (the absolute path of `../dunst/rules.md`), the output of `dunst --version` and the language guide.

Read the guide for the stack: [Blood](stacks/blood.md), [TypeScript](stacks/typescript.md), [Python](stacks/python.md), [Rust](stacks/rust.md) or [another language](stacks/other.md). For Effect, also read [Effect](stacks/effect.md). For a new Effect application, read [Alchemy](stacks/alchemy.md). For a web app, read [UI](stacks/ui.md). When you adopt or change a check, read [gates](gates.md).

Never run project tools or create a worktree in the target before approval. Inspect copies. If you have no isolated worktrees or independent workers, present the proposal, mark what is unverified, and stop before dispatch.

## Run the workflow

- Approval covers only the agreed design. Get separate permission for commits, external services, publication and destructive changes. Stop for a new decision if the scope changes.
- Give each worker its role file, step inputs and the absolute `facts.md` path, and tell it to read that file first. Send cold probes only their prescribed prompt.
- Before each wave of workers, read [capacity](survey.md#set-capacity-before-dispatch). Readers run no builds, tests or checks. Verify the evidence for each item before you accept the work.
- Present all design decisions together and wait. After approval, leave uncertain rules on and record open choices under `## Waiting on you`.
- Give each builder its own branch, worktree and temporary directory. Run `dunst prepare` in the primary first, then `dunst prepare --offline` in each worktree.
- Only the primary runs the full check, one at a time, on the integrated tip. Create's first builder is the exception. Send a failure and its output to a fresh builder.
- Only the primary may publish, and only with the user's authorization. Otherwise report local branches and drafts.
