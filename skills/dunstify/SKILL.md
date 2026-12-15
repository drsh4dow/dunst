---
name: dunstify
description: Create a Dunst repository or migrate an existing one on explicit request.
disable-model-invocation: true
---

# Dunstify

Use only on explicit request. Preserve observable behavior unless the user approves a change. Finish with working examples to copy, passing checks and no remaining baseline.

## Set up

1. Confirm the host can isolate Git worktrees and run independent workers. Stop if either capability is missing.
2. Resolve this file’s real directory. Set `$DUNST` to the read-only `framework/` beside it. Exclude the installed skill from application scans and moves. If files are missing, stop. Never fetch a replacement.
3. Create a private state folder outside the worktrees. In `facts.md`, record the absolute `$DUNST` path, `$DUNST/VERSION` contents, language reference and kit path if present. On resume, resolve paths again and stop if the version changed.

Use `$DUNST/SPECIFICATION.md` for requirements, `$DUNST/GLOSSARY.md` for terms and `$DUNST/adoption/gates.md` for checks. Read the matching adoption guide: `typescript.md`, `python.md`, `rust.md` or `other.md`. Add `effect.md` or `ui.md` when applicable. Use the bundled scripts and templates.

## Run one workflow

[Create](create.md) for a new or empty repo. [Migrate](migrate.md) for existing code.

- **Assignments.** Give each reader and builder its role file, step inputs and the absolute path to `facts.md`. Have them read it first and resolve `$DUNST` from it. Send cold probes only their prescribed prompt.
- **Survey.** Start independent readers together. Readers never run project builds, tests or checks. Verify the evidence for each checklist item before accepting work.
- **Design review.** Present all design choices and recommendations together. Wait for approval before starting builders. After approval, keep rules on if uncertain and record unresolved choices under `## Waiting on you`. Allow a file-specific rule exception only to preserve a stored, sent or printed value.
- **Build.** Give each builder its own branch and worktree. Fill available slots. Builders commit and run the builder check.
- **Verify.** Only the primary runs the full check, serially on the integrated tip, except when Create uses it as the builder check. Send failures and output to a fresh builder for the responsible module.
- **Publish.** Only the primary may publish, with user authorization. Otherwise report local branches and drafts.
