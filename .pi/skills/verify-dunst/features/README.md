# Dunst verification map

Use [setup, Doctor, capture and cleanup](../SKILL.md) for every recipe.

- [Paired pilot](paired-pilot.md): validation, both arms, environment isolation, artifacts and retained workspaces.
- [Pilot negatives](pilot-negatives.md): two-digit ordering, noop, docstring and protected-file tampering.
- [Language kits](language-kits.md): installer validation, idempotency and conformance.
- [Agent worktrees](agent-worktrees.md): preparation, selection, cache drift, bounded survey and resume.

Pilot agents run inside a temporary `tallies` repo. Use absolute fixture paths and distinct `--out` directories. Don't quote `{prompt}` or `{prompt_file}` inside `--agent-cmd`; expansion supplies shell quotes. Exit 0 means grading finished. Inspect each arm's `report.json` checks by ID, `tamper` and `allChecksPassed`.

## Recipe format

Start with an H1 and a paragraph on observable behavior. Keep these H2s in order:

1. `Sub-features`: short IDs and behaviors.
2. `How to get to it (user POV)`: CLI entry points.
3. `Driving it with the CLI`: `Preconditions:` then labeled actions, literal commands and expected results.
4. `Gotchas`: traps that invalidate a run.
