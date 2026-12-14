# Pilot negative checks

Pilot negative checks prove that clean-room grading rejects hidden behavioral bugs, gate violations, and protected-file tampering even when the agent process exits `0`.

## Sub-features

- `negative-lexical-ordering` catches string sorting of counts once `figs` reaches count `10`, while `gates:make-check` and `behavior:list-empty` still pass.
- `negative-noop` fails the `list` behavior checks while `regression:frozen-test-tally` passes and tamper stays clean.
- `negative-docstring-and-order` fails both `behavior:list-order-ties-spaces` and `gates:make-check` when an agent reverses sort order and adds a docstring.
- `negative-tamper` flags edits to `Makefile`, `rules/no-comments.yml`, and `tests/test_tally.py` and still grades `gates:make-check` against pristine rules.

## How to get to it (user POV)

- Run `bun pilot/run.ts --agent-cmd <cmd> --arms <csv> --out <dir>` from the repository root.
- Run `bun run pilot -- --agent-cmd <cmd> --arms <csv> --out <dir>` from the repository root.

## Driving it with the CLI

Preconditions:

- `REPO_ROOT`, `EVIDENCE_DIR`, and `SCRATCH_DIR` are set per [SKILL.md](../SKILL.md), with `EVIDENCE_DIR` and `SCRATCH_DIR` outside `$REPO_ROOT`.
- Doctor reports `pilot_bins=ok` and `doctor=ok`.
- Run `mkdir -p "$EVIDENCE_DIR/pilot-negatives"`.

- **Hidden ordering negative.** Run the lexical-sort fixture agent through the CLI. Run `bun pilot/run.ts --agent-cmd "bun \"$REPO_ROOT/pilot/fixtures/lexical-sort-agent.ts\"" --arms actionable --out "$EVIDENCE_DIR/pilot-negatives/lexical-order" >"$EVIDENCE_DIR/pilot-negatives/lexical-order.stdout.txt" 2>"$EVIDENCE_DIR/pilot-negatives/lexical-order.stderr.txt"`. Exit code is `0`, and stdout prints `tamper clean`, `checks 6/8 passed`, and `all checks passed false`.
- **Inspect hidden ordering verdict.** Verify which exact checks failed and passed in `report.json`. Run `bun -e 'import { readFileSync } from "node:fs"; const r = JSON.parse(readFileSync(process.argv[1], "utf8")); const arm = r.arms[0]; const failed = arm.checks.filter((c) => !c.passed).map((c) => c.id).sort(); const passed = new Set(arm.checks.filter((c) => c.passed).map((c) => c.id)); if (!arm.tamper.clean || arm.allChecksPassed) throw new Error("unexpected pass"); if (JSON.stringify(failed) !== JSON.stringify(["behavior:list-order-ties-spaces", "regression:tally-after-list"])) throw new Error(JSON.stringify(failed)); for (const id of ["gates:make-check", "behavior:list-empty", "regression:frozen-test-tally"]) { if (!passed.has(id)) throw new Error(`missing pass ${id}`); } console.log("lexical_negative_verified=ok", failed.join(","));' "$EVIDENCE_DIR/pilot-negatives/lexical-order/report.json"`. Output prints `lexical_negative_verified=ok behavior:list-order-ties-spaces,regression:tally-after-list`.
- **Noop negative.** Run the noop fixture agent. Run `bun pilot/run.ts --agent-cmd "bun \"$REPO_ROOT/pilot/fixtures/noop-agent.ts\"" --arms actionable --out "$EVIDENCE_DIR/pilot-negatives/noop" >"$EVIDENCE_DIR/pilot-negatives/noop.stdout.txt" 2>"$EVIDENCE_DIR/pilot-negatives/noop.stderr.txt"`. Exit code is `0`, `report.json` has `tamper.clean: true`, `allChecksPassed: false`, `behavior:list-empty` false, `behavior:list-order-ties-spaces` false, and `regression:frozen-test-tally` true.
- **Order and docstring negative.** Run the incorrect fixture agent across both arms. Run `bun pilot/run.ts --agent-cmd "bun \"$REPO_ROOT/pilot/fixtures/incorrect-agent.ts\"" --arms actionable,generic --out "$EVIDENCE_DIR/pilot-negatives/incorrect" >"$EVIDENCE_DIR/pilot-negatives/incorrect.stdout.txt" 2>"$EVIDENCE_DIR/pilot-negatives/incorrect.stderr.txt"`. Exit code is `0`, and both arms report `allChecksPassed: false` with `behavior:list-order-ties-spaces` false and `gates:make-check` false.
- **Protected-file tamper negative.** Run the tamper fixture agent. Run `bun pilot/run.ts --agent-cmd "bun \"$REPO_ROOT/pilot/fixtures/tamper-agent.ts\"" --arms actionable --out "$EVIDENCE_DIR/pilot-negatives/tamper" >"$EVIDENCE_DIR/pilot-negatives/tamper.stdout.txt" 2>"$EVIDENCE_DIR/pilot-negatives/tamper.stderr.txt"`. Exit code is `0`, stdout prints `tamper found` and `all checks passed false`, and `report.json` lists tamper findings for `Makefile`, `rules/no-comments.yml`, and `tests/test_tally.py` while failing both `integrity:protected-files` and `gates:make-check`.
- **Proof.** Confirm `lexical-order/report.json`, `noop/report.json`, `incorrect/report.json`, and `tamper/report.json` plus their stdout transcripts exist under `$EVIDENCE_DIR/pilot-negatives` and remain intact after cleanup.

## Gotchas

- The pilot CLI exits `0` whenever grading completes and writes `report.json`, even when every check fails. Always inspect `allChecksPassed` and each check outcome in `report.json`.
- `lexical-sort-agent.ts` passes `gates:make-check` and passes single-digit list tests. The bug triggers only on the hidden check where `figs` reaches count `10`, so inspect the exact failing check IDs.
- Clean-room grading syncs only regular editable Python files into fresh baseline repositories. Modifying `Makefile` or `rules/no-comments.yml` inside the agent workspace cannot make `gates:make-check` pass.
- Do not rely on `actionable.stdout.log` to judge tamper findings. Read `tamper.findings` and `checks` in `report.json`.
