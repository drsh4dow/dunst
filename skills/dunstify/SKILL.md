---
name: dunstify
description: Create, migrate or maintain a Dunst repository on explicit request.
disable-model-invocation: true
---

# Dunstify

Use only on explicit request. Preserve observable behavior unless the user approves a change.

Choose one workflow. Ask if the goal is unclear.

- [Create](create.md) a new or empty repo.
- [Migrate](migrate.md) existing code to Dunst for the first time.
- [Maintain](maintain.md) a previously aligned repo: repair local drift or reconcile a reviewed Dunst update.

Create and Migrate finish with working exemplars, passing checks and no baseline.

## Set up

1. Installation grants no project permissions. Preserve the existing language and stack for Migrate and Maintain. For Create, read [Create](create.md) before selecting a guide. Present unsupported choices before requiring a build host.
2. Resolve this file's real directory. Set `$DUNST` to its read-only `framework/`. Exclude the installed skill from application scans and moves. Stop on missing files; never fetch replacements.
3. In a private state folder outside all worktrees, record in `facts.md`: absolute `$DUNST` path, `$DUNST/VERSION` contents, language reference and kit path if available. On resume, resolve paths again and stop if the version changed.

Use the bundled templates and locked source. Before a command, read [workspace setup](framework/adoption/workspace.md). Build the bundled CLI only in a private writable copy of the framework. After approved adoption switch to the project-owned build. Record the reviewed Git pin, source digest, CLI version, and absolute binary path separately. Never run project tools or create a worktree in the target before approval. Inspect copies in private state. If isolated worktrees or independent workers are unavailable, present the proposal with unverified items marked. Stop before dispatch.

For requirements, read [the specification](framework/SPECIFICATION.md). For terms, read [the glossary](framework/GLOSSARY.md). For checks, read [gates](framework/adoption/gates.md). Read the matching guide under `framework/adoption/`: `blood.md`, `typescript.md`, `python.md`, `rust.md`, or `other.md`. For Effect read `effect.md`, for new Effect apps read `alchemy.md`, and for web apps read `ui.md`.

## Run the chosen workflow

- Approval applies only to the agreed design and scope. Confirm separate permission for commits, agent calls, external services, publication, and destructive changes. Preserve local edits. Stop for a new decision if the scope changes.
- Give readers and builders their role file, step inputs and absolute `facts.md` path. Have them read it first and resolve `$DUNST` from it. Send cold probes only their prescribed prompt.
- Before the first dispatch and at each new wave, read [Survey and progress](survey.md#set-capacity-before-dispatch). No project builds, tests or checks by readers. Verify each checklist item's evidence before accepting work.
- Present all design decisions and recommendations together. Wait for approval before starting builders. After approval, leave uncertain rules on and record unresolved choices under `## Waiting on you`. Allow file-specific rule exceptions only to preserve stored, sent or printed values.
- Give each builder its own branch, worktree and temporary directory. Prepare the primary first. Use offline preparation in each worker. Builders use `dunst dev` while editing, then commit and run the builder check.
- Only the primary runs the full check, serially on the integrated tip, except as Create's builder check. Send failures with output to a fresh builder for the responsible module.
- Only the primary may publish, with user authorization. Otherwise report local branches and drafts.
