# Adopting the gates

A gate is a check that exits nonzero. Most are the project's own tools: formatter, linter, type checker, dead-code finder. `dunst lint` adds the architecture rules.

1. Before you install anything, run the project's checks and compare them with the kit's. Confirm that each tool sees every source root. An import check can pass on zero modules.
2. For existing code, [pin the behavior](pins.md). Format in a separate commit with the pinned formatter.
3. Run `dunst init --language <language>` in a clean worktree. It never overwrites a file. Merge each file it reports as `kept` by hand, fill every `<fill-...>` value, then run `dunst prepare`.
4. Add `dunst lint` as the last step of the project's check command and of CI.
5. Build one working example per layout noun before you move the rest.

## The ceiling

Compare the installed rules with the settings the linter resolves for a source file and a test file. A preset can skip an extension, override tests or leave out plugin rules. Turn on each candidate rule and count what it finds.

Before you call two rules a collision, try every valid spelling, including what the formatter prints. An awkward spelling that passes disproves the collision, although you need not recommend it. If two rules together forbid a construct, that is a ban and not a collision. Approvals in a kit do not transfer to the project.

## Fixtures

Pair each new or changed gate with one file that must fail and one normal file that must pass. Match the message, because an unrelated compile error also exits nonzero.

- **Bans.** Try direct calls, aliases, other import forms, globals and properties. An owner may use its own API but not another owner's.
- **Boundaries.** Import past the edge of a folder three levels deep, and import a type across runtimes.
- **Registry.** Add a feature. Expect `dunst lint` to report drift, `dunst lint --fix` to repair it, and a second run to change nothing.

## The baseline

`budget.txt` holds the count of old violations per file and rule. It covers the project's linters and `dunst lint`. Counts can only fall.

1. Run `dunst budget record`. For size and width, write `<path> <count> baseline` in `size-limits.txt`.
2. While a baseline exists, replace the lint step in the project's check command with `dunst budget check`. It rejects an increase and also a decrease you have not recorded. `dunst lint` reports only what exceeds the baseline.
3. When you move files, rename their entries in the same commit.
4. At zero, run `dunst budget finish` and restore the lint step.

A failed tool is not a count of zero. Never baseline a compiler error, a missing proof or a permission violation.

## Test value

This optional CI job shows whether each new test earns its place. Mutate the changed files, then repeat without each new test in turn. Compare the IDs of the killed mutants. If removing a test loses no kill, the test caught nothing new.
