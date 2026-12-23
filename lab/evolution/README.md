# Python roadmap measurements

The [roadmap check](../../tools/dunst/src/client/bench/studies/evolution.blood) processes each variant in roadmap order, **including failures**. Supply source maps, grades, task ID, whole-attempt usage and `probeCount`. Count frozen external probe executions (task, baseline and prior accepted checks, including reruns), not coverage. Use a frozen baseline, identical roadmap, fresh contexts and independent grading. Synthetic checks: `dunst-bench test:lab`.

`baseline` measures the first `initial`. Each subsequent `initial` must equal the last successful `files` or, before any success, the baseline. The evaluator rejects drift, inaccurate change lists, edits outside Python source, contradictory successes and invalid resource values without executing the app.

## Attempts and accepted changes

- `steps` reports grades, changed paths, findings, usage, separate agent and final verification milliseconds, and **accepted** source metrics after each attempt. `cumulative` covers all steps so far; `totals` covers the sequence.
- Success rate and cost/input/output per success include failed attempts. Per-success ratios are null without successes. Missing usage makes that resource’s sum and ratio null.
- `violations` counts findings under applicable rules, not unique defects. `regressions` counts failed regression probes; `regressionRate` is the fraction of attempts with any.
- `obsoleteRemoval` reports the full retirement grade only if `show` previously landed; otherwise null, even if the final requirement holds. File deletion doesn’t prove removal.
- Growth counts net files and physical lines since baseline, including generated files. Frozen test growth and exception ledger edits are zero by design. `retouched` lists paths changed by this and earlier accepted steps. `sharedFiles` counts accepted touches per repeated path, including creation and deletion. Overlap doesn’t imply merge conflicts.

## Source signals

- `duplicateTriples`: repeated occurrences after the first across the snapshot. Form overlapping three-line windows within files after trimming lines and dropping blanks and lines starting with `#`.
- `thinForwarders`: undecorated synchronous functions with only required positional parameters (including none). Their sole statement returns a call to a name or dotted name with exactly those arguments unchanged and in order.
- `suppressionComments`: Python comments starting with `noqa`, `nosec`, `type: ignore`, `pyright: ignore`, `ruff: noqa`, `pylint: disable`, `fmt: off/skip` or `pragma: no cover`, case-insensitive.

If `python -IS` fails to parse or tokenize even one file, `unparsed` lists affected paths and both syntax-based counts are null.

Review matches: repetition can be intentional, forwarding can enforce boundaries and directives needn’t evade gates. Short dependent sequences can’t establish maintainability or policy superiority.
