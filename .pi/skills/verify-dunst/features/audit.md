# Audit execution and proofs

## Capture every path

Use Linux x86-64, strace 7.3, and a private evidence directory outside Git. Compare the reviewed pre-port inventory with `audit/migration/*.tsv` and `audit/suites.tsv`. Account for every former command, helper, test, and generated copy. Require an explicit role and purpose for every executable.

1. Run `dunst audit sources` in the reviewed tree. This checks source and inventory only.
2. Use an independently bootstrapped tracer CLI to capture each suite in its required directory. Use the exact suite ID and invocation in the reviewed list. For example, from a fresh workspace run `dunst audit trace <evidence> bootstrap-test <absolute-blood> test --frozen`. From the repository root run `dunst audit trace <evidence> ci-check <absolute-dunst> check:cold`.
3. Include bootstrap, linked worktrees, separate CI jobs, every kit, Alchemy, pilot, studies, standalone skill journeys, offline install, rollback, and failures. Retain traces and receipts. Check suite ID, status, trace hash, and actual arguments. For origin pins, derived tools and sandbox paths, read [audit/USAGE.txt](../../../../audit/USAGE.txt).
4. Run `dunst audit <evidence>`. Require complete coverage. Reject interpreted Dunst logic, undeclared executables, fallback paths, and skipped suites. In separate disposable workflow copies introduce an inline program and a pinned target interpreter performing Dunst policy. Use `dunst audit workflow <copied-file>` and require rejection in both cases. Never run planted workflow commands.

## Require real proofs

Run `dunst check:cold` with verdict reuse disabled. Compare the evidence with the independent [finite safety inventory](../../../../SPECIFICATION.md#finite-safety-checks). Require separate safety and implementation verdicts for scheduling, publication, budgets, and inventory. Check reached cases, bounds, graph counts, and shortest mutant witnesses.

Repeat in separate copies after omitting a case, truncating exploration, skipping a model, changing only scheduler dispatch after failure, or leaving a mutant alive. Each run must fail for the intended reason. A bounded, sampled, unknown, or violated result cannot satisfy a required proof.

For paired performance evidence, read [equivalent work](../../../../CONTRIBUTING.md#compare-equivalent-work). For fresh-agent comparisons, read [experiments](../../../../EXPERIMENTS.md#reproduce-controlled-studies).
