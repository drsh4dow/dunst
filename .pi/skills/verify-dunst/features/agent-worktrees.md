# Agent worktrees

Use the [setup and Doctor](../SKILL.md) in a clean shell. Capture each exit status and both streams. Keep the evidence outside the checkout.

## Sub-features

- `agent-start`: prepare and reuse local installations in linked worktrees.
- `agent-edit`: include dependents and reject an invalid imported file.
- `agent-survey`: limit workers and resume only at a verified checkpoint.
- `agent-release`: compare native work on warm and cold public commands.

## How to get to it (user POV)

Use `sh scripts/prepare.sh` in Dunst or `sh tools/prepare.sh` in an installed kit. Use `dev` during edits. Before integrated handoff run `check` and `check:cold`.

## Driving it with the CLI

Preconditions: use the same shell for each capture. Before `edit` or `release`, run [language kit conformance](language-kits.md) and prepare Alchemy once. `start` and `survey` need only the root checkout.

```sh
out="$EVIDENCE_DIR/agent-worktrees"
mkdir -p "$out"
capture ready 0 sh scripts/prepare.sh --check
capture warm 0 sh scripts/prepare.sh --offline
capture start 0 bun test ./scripts/prepare.test.ts
capture edit 0 bun run test:cache
capture survey 0 bun test ./scripts/survey
capture capacity 0 bun skills/dunstify/framework/scripts/survey/index.ts capacity 2
capture release 0 bun run test:performance "$out/performance"
```

Require no installer on the warm run. Compare `results.jsonl` with the raw logs. Type checking must hit in the second worktree and miss after each code edit. The cold check must execute the same tests without hits.

In a disposable linked worktree, prepare offline. Have one worker change a module, use `dev` and report the selected tests. Give another worker the queue and one verified record. Require it to skip verified work, report pending and blocked counts and stop on commit or bundle drift. Follow [survey and progress](../../../../skills/dunstify/survey.md).

## Gotchas

- A successful Turbo command can select zero tasks. Inspect the emitted task IDs and native work.
- Measure cold and warm scenarios on the same host. One run cannot establish a speedup.
