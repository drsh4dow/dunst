Install gates without moving files. Require run branch and worktree, build and test commands, each scout's tool, version, config path, command and counts file; from `facts.md`, language, kit path if applicable, `$DUNST` and `design.md` path. If inputs are missing, name them and stop.

Read `design.md`, gates and adoption in `$DUNST/SPECIFICATION.md`, `$DUNST/adoption/gates.md` and the language guide's `Baseline` section. Run builds, gates and individual tests as needed. Only the primary runs the whole suite after you report.

1. Format the whole repo; commit formatting alone. Verify formatter check exits 0. No other auto-fix.
2. From the trusted distribution root, for a matching kit run `dunst kit apply <repo> --language <language>`, reconcile `kept` files and fill placeholders per design. Without one, include the locked `tools/dunst/` workspace and bootstrap registry. Copy scout configs for all gates not covered by a kit. If approved, apply the `cn` swap per `$DUNST/adoption/ui.md` in a separate commit. Apply the [workspace design](../framework/adoption/workspace.md), rebuild and select the target CLI, run `dunst prepare` and `dunst registry`, and stage lockfiles. Verify no `<fill-` remains and each gate runs.
3. In the ledger disable approved rules with reasons alongside, restricting kept-value exceptions to their single file with date. Cite a design item, collision pair or standing choice from `$DUNST/SPECIFICATION.md` for each.
4. Baseline violations by file and rule with `dunst budget record`. Keep raw gate definitions; never baseline workspace drift. Add a `size-limits.txt` line per oversized file and over-wide folder. Provide one **record** command regenerating all baselines from tools, only lowering counts. Compare gate totals to scout counts files; report differences.
5. Preserve the public commands and verify coverage before dispatch. **Gates** runs every gate without tests. **Check** runs gates, proofs, then tests. `dunst budget finish` refuses remaining counts. At zero it removes the baseline and restores raw gates. Preserve behavior pins. Verify gates exits 0, then nonzero with one added violation of a baselined rule. Undo it. Verify finish refuses a nonzero baseline.
6. Keep a negative fixture per gate, including [workspace negatives](../framework/adoption/workspace.md#prove-coverage), and test for expected rejection. Run those tests alone; require passing results.
7. Prepend map, exemplars by noun, bans, folder rule, placement order and rules off with reasons to `CODING_STANDARDS.md`. Leave existing `AGENTS.md` untouched; defer its `kept` reconciliation to the final doc builder. Require Markdown to pass.
8. If CI exists, use direct commands to build from lockfiles and run `dunst check:cold` noninteractively.
9. Commit and time one gates run.

Return commands and evidence per step or `skip: <reason>`, base commit, check, gates, record and finish commands, wall and CPU time and machine core count.
