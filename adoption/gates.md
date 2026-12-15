# Adopting the gates

## The gates

Choose a kit: [TypeScript](typescript.md), [Python](python.md) or [Rust](rust.md). The [kit mapping](../SPECIFICATION.md#shipped-kit-mapping) shows which files and tools implement each [gate](../SPECIFICATION.md#core-and-optional-gates). For [another language](other.md), start with a small real project.

1. **Check coverage before installing.** Compare the project's commands with the kit's. Run the tools on real source. Verify which files, plugins and runtime directories they cover. An import check can pass after reading zero modules.
2. **For a migration, [pin observable outputs](pins.md) before editing.** Format with the kit's pinned formatter in a separate commit so later diffs show structural changes.
3. **[Apply a kit](../DISTRIBUTION.md#apply-a-kit) in a clean worktree.** Set `$DUNST` to the absolute path of a standalone snapshot or the installed Dunstify skill's `framework/` directory. Run [`kit.ts`](../scripts/kit.ts) with your kit name (`python`, `rust` or `typescript`), e.g. `bun "$DUNST/scripts/kit.ts" python /path/to/repo`.
4. **Review every `kept` line.** Merge those files by hand, except registries: regenerate those. Replace the placeholders and run the kit's gate tests to catch missed values.
5. **Build one working example** for each repeated noun in the layout map before moving the rest. For a migration, track existing violations in a [baseline](#the-baseline).

## The ceiling

Compare the installed tool's rule list with the **resolved** settings for source and tests. Presets can disable rules by extension, override test files or enable only part of a plugin. Review the old config's exclusions alongside the [ledger](../SPECIFICATION.md#lint-ceiling-and-ledger). Count findings with each candidate rule enabled.

Before disabling a rule, distinguish three cases:

- **Collision:** shrink the example and test every valid spelling, including formatter output, with both rules on. If changing one option resolves the conflict, narrow that option. Keep the proof with the ledger change and rerun it on upgrades. See the [TypeScript collision tests](../templates/collisions.test.ts).
- **Ban:** two rules might simply forbid a construct. That doesn't justify disabling either.
- **Redundancy:** if a type, tool or `LICENSE` already says the same thing, seek explicit approval to disable the rule.

Review narrowed options and path-specific overrides as closely as disabled rules. A kit's approvals don't transfer to another repository.

## Portable scripts

Run the copied scripts from the target's Git root. For a TypeScript ledger and one source root:

```sh
sh tools/file-size.sh size-limits.txt
sh tools/width.sh size-limits.txt src
sh tools/expiry.sh size-limits.txt oxlint.config.ts
sh tools/markdown.sh markdown-paths.txt
```

- [File size](../scripts/file-size.sh) checks the whole repository unless you pass paths after the limits file. Mark generated files with `linguist-generated` in `.gitattributes`.
- [Width](../scripts/width.sh) takes one or more source roots as separate arguments. See the [limits file format](../SPECIFICATION.md#bounded-context) and [how to group a wide folder](SHALLOW-SIGNALS.md).
- [Expiry](../scripts/expiry.sh) reads `until YYYY-MM-DD`. Pass **every** config that can hold an [exception](../SPECIFICATION.md#exceptions-and-suppressions). It won't catch a missing date. Check the reason, approval and date in review.
- [Markdown](../scripts/markdown.sh) reads one shell pattern per line. From a subfolder, `git ls-files` reports relative paths that can miss files and misapply patterns.

## The comment check

Inventory comments before installation with the same ast-grep rule you'll enforce: [TypeScript and TSX](../templates/typescript/rules/no-comments.yml), [Python](../templates/python/rules/no-comments.yml) or [Rust](../templates/rust/no-comments.yml). `ast-grep scan --rule <rule-file> --report-style short <source-root>` lists sites and exits 1 on matches.

Check doc comments, suppression directives and shebangs against the [subtraction policy](../SPECIFICATION.md#subtraction). A grammar may treat consecutive `//` lines as separate nodes. If a multi-line license needs one block comment, preserve the legal text. Test a real header both at the top and after code.

## Messages and fixtures

Assert the [expected diagnostic](../SPECIFICATION.md#gate-diagnostics-and-self-tests), not just a nonzero exit. An unrelated compile error can make a negative fixture look successful.

- **Bans:** test [each API](../SPECIFICATION.md#bans) in the runtime that provides its replacement. Try direct calls, aliases, alternate imports, globals and property access. Verify the owner can use its API but not another owner's.
- **Paths:** in a disposable checkout, copy the fixture to a path the tool checks and clean up afterward. Include type-only imports and a reference past a nested edge.
- **Registries:** add a reserved file without regenerating. Check for drift, regenerate, then verify a second run changes nothing.

## The baseline

Use a native baseline where possible. Count remaining findings, including comment matches, by path and rule. Checking only the diff misses new violations outside changed lines.

Follow the [baseline lifecycle](../SPECIFICATION.md#adoption-mechanisms) for [TypeScript](typescript.md#baseline), [Python](python.md#baseline) or [Rust](rust.md#baseline):

1. **Record** current counts. In `size-limits.txt`, `path count baseline` records the measured size or width, not room to grow. The budget scripts replace literal command sequences. Keep those matches in sync with the task runner and commit its edits with the generated files.
2. **Check** for increases and unrecorded decreases. Record lower counts and remove entries that now fit. When moving a file, rename baseline keys and both endpoints of recorded import edges in the same change.
3. **Finish at zero.** Compare the pins again and review cleanup **before** running `finish`. The kits delete the entire `pins/` directory and their budget script. Run the full check with the original gates restored.

## The check command

Run local gates cheapest first, then the project's tests, including the gate fixtures. Keep slow optional CI jobs separate. For browser apps, see [UI properties](ui.md#ui-properties).

For [Test value](../SPECIFICATION.md#testing), run the mutation tool on changed source files. Repeat without each added test in turn, using the same mutants. Compare the IDs of killed mutants, not just scores or exit codes. If removing a test loses no kills, it caught no otherwise missed mutant. Measure runtime before requiring this job.
