# Pilot negative checks

An agent can exit 0 and still fail hidden behavior, gates or integrity checks.

## Sub-features

- `negative-lexical-ordering`: sorting counts as strings fails at 10.
- `negative-noop`: no implementation.
- `negative-docstring-and-order`: reversed sort and a forbidden docstring.
- `negative-tamper`: protected files changed.

## How to get to it (user POV)

`bun pilot/run.ts --agent-cmd <cmd> --arms <csv> --out <dir>` or `bun run pilot --` with the same flags.

## Driving it with the CLI

Preconditions: [Doctor and capture](../SKILL.md). Follow the [pilot conventions](README.md).

```sh
out="$EVIDENCE_DIR/pilot-negatives"
mkdir -p "$out"
negative() {
	capture "$1" 0 bun pilot/run.ts --agent-cmd "bun \"$REPO_ROOT/pilot/fixtures/$2-agent.ts\"" \
		--arms "$3" --out "$out/$1"
}
negative lexical-order lexical-sort actionable
negative noop noop actionable
negative incorrect incorrect actionable,generic
negative tamper tamper actionable
```

Require `allChecksPassed: false` for every arm in each `<case>/report.json`:

- **lexical-order:** stdout says `tamper clean`, `checks 6/8 passed`. Only `behavior:list-order-ties-spaces` and `regression:tally-after-list` fail. Verify `gates:make-check`, `behavior:list-empty` and `regression:frozen-test-tally` pass.
- **noop:** `tamper.clean` is true. `behavior:list-empty` and `behavior:list-order-ties-spaces` fail; `regression:frozen-test-tally` passes.
- **incorrect:** both arms fail `behavior:list-order-ties-spaces` and `gates:make-check`.
- **tamper:** stdout says `tamper found`. Check `tamper.findings` for `Makefile`, `rules/no-comments.yml` and `tests/test_tally.py`. Both `integrity:protected-files` and `gates:make-check` fail.

## Gotchas

Single-digit cases miss the lexical bug: the hidden test gives `figs` 10 tallies. Grading copies only editable regular Python files into pristine repos, so weakening the agent's Makefile can't fool the gate. Read findings from the report, not the agent log.
