# Adopting the gates

## The gates

Choose [Blood](blood.md), [TypeScript](typescript.md), [Python](python.md) or [Rust](rust.md). The [kit mapping](../SPECIFICATION.md#shipped-kit-mapping) lists tools and files per [gate](../SPECIFICATION.md#core-and-optional-gates). For [another language](other.md), start with a small real project.

1. **Before installing**, compare project and kit commands on real source. Map [workspace projects](workspace.md#map-the-work) and verify file, plugin and runtime coverage: import checks can pass on zero modules.
2. **Before migrating**, [pin observable outputs](pins.md). Format separately with the kit's pinned formatter and commit before structural edits.
3. **[Apply a kit](../DISTRIBUTION.md#apply-a-kit) in a clean worktree.** From a trusted distribution root run `dunst kit apply <target> --language python`, substituting the approved language. Rebuild the target CLI and run `dunst prepare`.
4. **Review every `kept` line.** Regenerate kept registries; merge other kept files by hand, including `node_modules/` and `.dunst/` in `.gitignore`. Fill placeholders and run gate tests to catch omissions.
5. **Build one working example** per recurring layout noun before moving the rest. Track existing violations in a [baseline](#the-baseline).

## The ceiling

Compare installed rules with **resolved** source and test settings. Presets can skip extensions, override tests or omit plugin rules. Review old exclusions against the [ledger](../SPECIFICATION.md#lint-ceiling-and-ledger). Enable each candidate rule and count findings.

- **Collision:** minimize the case. Test every valid spelling, including formatter output, with both rules on. Even an awkward spelling that passes disproves a collision. It needn't become the recommended fix. If no spelling passes, narrow one option if sufficient. Commit the proof with the ledger change and rerun on upgrades. See `dunst test:kits`.
- **Ban:** two rules forbidding a construct don't justify disabling either.
- **Redundancy:** even if a type, tool or `LICENSE` duplicates a rule, get explicit approval to disable it.

Prefer a clear fix that passes. If the only fix obscures intent, show the code and diagnostic. Keep the rule enabled and seek explicit approval for the narrowest ledger change. Review narrowings and path overrides like disabled rules. Kit approvals don't transfer.

## Portable gates

Run `dunst gates` at the target Git root. To isolate a failure in a project with source under `src/`, run the corresponding command:

```text
dunst file-size size-limits.txt
dunst width size-limits.txt src
dunst expiry size-limits.txt
dunst markdown markdown-paths.txt
```

Include every configured source root for width and each additional ledger for expiry. In disposable copies, pair each positive control with a violation:

- **File size:** mark generated files `linguist-generated`. Try a source file of 20,000 bytes, then one byte more.
- **Width:** try 20 direct entries, then 21. Ignored paths must not change the outcome. Lower or delete stale baselines. See [grouping wide folders](SHALLOW-SIGNALS.md).
- **Expiry:** include `size-limits.txt` and every [exception](../SPECIFICATION.md#exceptions-and-suppressions) config. Reject expired dates and dates over 90 days ahead.
- **Markdown:** add an unlisted, nonignored document. Require rejection until covered by `markdown-paths.txt`.

## The comment check

Inventory comments in the application and tests. Use the target parser for language-specific syntax. Run the compiled kit checks through `dunst gates`.

Check docs, suppressions and shebangs against [subtraction policy](../SPECIFICATION.md#subtraction). Consecutive `//` lines may parse separately. Preserve legal text when converting licenses to one block comment. Test a real header both first and after code.

## Messages and fixtures

Assert the [expected diagnostic](../SPECIFICATION.md#gate-diagnostics-and-self-tests). Unrelated compile failures can also exit nonzero.

- **Bans:** test [each API](../SPECIFICATION.md#bans) in its replacement's runtime: direct calls, aliases, alternate imports, globals and properties. Owners may use their own API but not another's.
- **Paths:** copy fixtures into scanned paths in a disposable checkout; clean up afterward. Include type-only imports and imports past nested edges.
- **Registries:** add a reserved file. Verify drift, regenerate, then check a second run changes nothing.

## The baseline

Count remaining findings by path and rule across all files. Compare the proposed baseline with the original tool output. A tool failure cannot mean zero findings.

1. Run `dunst budget record` to record measured counts without headroom. For size and width, use `path count baseline` in `size-limits.txt`.
2. Run `dunst budget check`. Require rejection of both an increase and an unrecorded decrease. Record lower counts and check again. On moves, rename keys and both import endpoints together.
3. Compare all behavior pins. Run `dunst budget finish` only at zero. Verify baseline removal and raw gates with `dunst check:cold`. Preserve the behavior evidence.

## The check command

Use the [verified workspace commands](workspace.md#run-from-the-git-root). Run local gates before required proofs, then run project tests including gate fixtures. Separate slow optional CI jobs. For browser apps, see [UI properties](ui.md#ui-properties).

For [Test value](../SPECIFICATION.md#testing), mutate changed source files. Repeat without each new test in turn, using identical mutants. Compare killed IDs, not scores or exit codes. No lost kills means the test caught no otherwise missed mutant. Measure runtime before requiring the job.
