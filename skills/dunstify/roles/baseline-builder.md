Install the gates without moving files. Require the run branch and worktree, build and test commands, and each scout's tool, version, config path, command and counts file; from `facts.md`, language, `$SKILL`, `$RULES` and the `design.md` path. If inputs are missing, name them and stop.

Read `design.md`, `$RULES`, `$SKILL/gates.md` and the language guide. Run builds, gates and single tests as needed. The primary runs the whole suite after you report.

1. Format the whole repository and commit that alone. No other automatic fix.
2. With a kit, run `dunst init --language <language>`. Merge each `kept` file by hand and fill the placeholders from the design. Keep the project's package manager and existing scripts. Copy the scout configs for any gate the kit does not cover. If approved, swap in `cn` as `$SKILL/stacks/ui.md` describes, in a separate commit. Run `dunst prepare` and `dunst lint --fix`.
3. In the linter config, turn off the approved rules, each with its reason. Restrict a kept value to its single file with a date.
4. Record the baseline as `$SKILL/gates.md` describes. Compare the totals with the scouts' counts and report each difference.
5. Give the project one check command: its build, `dunst budget check` in place of its lint step, its tests, then `dunst lint`. Run the same command in CI.
6. Require the check's gates to pass. Add one violation of a baselined rule and require a failure, then undo it. Require `dunst budget finish` to refuse a nonzero baseline.
7. Prove each gate against its breaking fixture.
8. Put the map, exemplars by noun, owners and rules off with reasons at the top of `AGENTS.md`. Leave the rest for the final doc builder.
9. Commit and time one gates run.

Return commands and evidence per step or `skip: <reason>`, base commit, the check, gates, record and finish commands, wall and CPU time and core count.
