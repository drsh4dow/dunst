# Verify agent worktrees and migration

## Prove scheduling before dispatch

Follow [bootstrap](../../../../adoption/workspace.md#bootstrap-without-dunst) in separate fresh online and provisioned offline copies. From `tools/dunst/`, run `blood test --frozen --show-output` directly with verdict reuse off. Keep the output. Refuse missing locks, a wrong compiler, or a stale store without changing pins.

For the four-task diamond, start all pending with two slots. Offer start, succeed, fail, timeout, cancel, and late completion. Check parallel work and blocked dependents. Require separate proofs of safety, conformance, and launches. Check prerequisites, single starts, cancellation, capacity, nonterminal progress, and success only after every required pass. Require the faulty start after failure to produce a replayable violation.

## Verify selection and limits

1. Run `dunst prepare` in the primary. Create an isolated linked worktree with `git worktree add --detach <path> HEAD`. In it run `dunst prepare --offline`. Compare [plan, listings, and receipts](../../../../adoption/workspace.md#prove-coverage). Confirm private writable outputs and no network access.
2. Run `dunst dev` after changing a shared module and after adding an untracked source. Expect affected dependents. Check full fallback for missing bases, empty selection, configuration, and unknown paths.
3. Run `dunst gates`, `dunst check` twice, and `dunst check:cold`. The first runs no tests. Both ordinary checks and the cold check repeat all scheduled work without task reuse. Introduce a breaking edit. Require both ordinary and cold checks to catch it. Run `dunst test:cache` on isolated fixtures.
4. Exercise the [portable gates](../../../../adoption/gates.md#portable-gates). In the width fixture run `dunst check`. At 20 entries require exit 0 and a dependent launch. At 21 require exit 1 and no dependent launch. Try ignored entries and stale baselines.
5. Run `dunst test:process`. Require refusal on failure, one byte over the limit, deadline expiry, and cancellation. Inspect descendants and receipts.

## Verify migration evidence

Follow [survey and progress](../../../../skills/dunstify/survey.md) for tools, queue columns, and checkpoint fields. Run `dunst test:scripts` on the mixed-language fixtures. Compare `dunst measure <repo>` with the original inventory for aliases, cycles, copies, counts, and command results. Missing parser facts must fail. Use `dunst survey capacity 2` and `dunst survey wave <queue.tsv> 2`. Require only eligible work within capacity.

Run `dunst survey resume <repo> <state>` at the recorded clean revision and framework. Require success and no reprocessing of verified rows. Repeat with a dirty file, changed revision, or changed framework separately. Require refusal each time.

For each CLI, loopback HTTP, and file [scenario](../../../../adoption/pins.md), run `dunst pin record <name>.scenario` and `dunst pin compare <name>.scenario`. Require exit 0 for identical and masked output. Change one unmasked byte. Expect exit 1 with the first differing step, line, and column. Include errors and check that no server survives either outcome.
