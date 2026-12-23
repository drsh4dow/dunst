# Maintain

Preserve the language, stack and local edits. Inspect a private copy before approval. Restore the rules the project agreed to. Take changes from a newer Dunst only when asked. If the project never adopted Dunst, offer [Migrate](migrate.md) and stop. Do not use `dunst init` to update a project.

## 1. Establish the starting point

Record the scope, project commit, paths and check commands in `facts.md`. Run the project's full check on a clean copy of that commit before any edit. If the command is missing, recover the last accepted one from history and report the gap.

Find the last accepted design in the project's history, `AGENTS.md`, gate configs and exceptions. The pinned Dunst version is in `package.json` or the CI workflow. It shows what is installed, not what the project adopted.

- **Drift:** compare with the project's accepted design, even if a newer Dunst exists.
- **Update:** record the old and target versions. Compare their kits: `templates/` in each release package. If the target is unavailable, ask for it.
- **Unknown base:** show the differences without a cause, and ask for a decision on each.

## 2. Compare and get approval

Trace each rule in scope from the guidance and examples to the real paths, owners, imports and checks. Look at what each gate scans, its baseline counts and its exceptions. A passing check can miss a gate that nobody calls. Compare the project's check command and CI with the approved ones. Name each missing gate, its last accepted command and a mistake that now escapes.

For an update, compare the old kit with the new kit and with the project. Keep deliberate local choices. Propose only the changes that apply. For an overlap, show the conflict and recommend a resolution.

If everything matches, report **no changes** and stop without edits. Otherwise present the smallest repairs, ports and pin changes together, and wait for approval. Record the approved items and the builder check in `facts.md`.

## 3. Repair and verify

Cover each stored, sent or printed value you might affect with an interface test or a [behavior pin](pins.md) recorded on the untouched commit. Stop on an unexplained difference.

Start one [maintenance builder](roles/maintenance-builder.md) with only the approved items. Compare its diff with the approvals before you fold it. Require the project's full check and every pin comparison to pass on the combined tip. Never refresh expected output to hide a change.

Report the branch, commits, kept customizations, deferred items, and results before and after. To roll back, revert the maintenance commits newest first, restore the earlier Dunst pin, run `dunst prepare` and repeat the check.
