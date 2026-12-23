# Dunst

**Make the right change the easiest one to copy.**

Dunst gives people and coding agents a layout to follow, a working example to copy and a check that catches the shortcut. Your own tools still run, test and build the project.

## Install

The binary supports Linux x86-64. There is no download until the v1.0.0 release. Until then, [build both binaries](CONTRIBUTING.md#build) and run these commands from the repository root:

```sh
tools/dunst/dunst-bench pack ./dist
npm install -g ./dist/dunst-1.0.0-linux-x64.tgz

# After v1.0.0, install from the release instead:
# npm install -g https://github.com/drsh4dow/dunst/releases/download/v1.0.0/dunst-1.0.0-linux-x64.tgz
```

`pnpm add -g` works too. Without Node, extract the archive with `tar` and put `package/bin` on `PATH`.

## Use

Choose `typescript`, `python`, `rust` or `blood`. Until v1.0.0, the TypeScript kit needs one edit before `dunst prepare`. Replace the Dunst URL in `package.json` with `file:/absolute/path/to/dist/dunst-1.0.0-linux-x64.tgz`.

```sh
git init shop && cd shop
dunst init --language python
dunst prepare
dunst lint
```

The kit's `AGENTS.md` lists the project's own commands, such as `pnpm run check`, `make check` or `cargo xtask check`. Each one ends with `dunst lint`. After you add or remove a feature, run `dunst lint --fix` to regenerate the registry.

`dunst lint` groups sites that share a remedy. The default report fits in 4 KiB. Use `dunst lint --rule file-size` to focus on one rule. Add `--all` to see every matching site and the full text. Run `dunst lint --all` for the complete report. The exit status always covers every rule.

## Example

Two checkouts can both see the last book before either sells it. Which operation does checkout need? The [Blood kit](templates/blood/src/features/checkout/command.blood) calls `Stock.reserve`. The [inventory client](templates/blood/src/client/inventory_file/edge.blood) holds the lock while it reads stock, decides whether to accept the order, and writes the new count. Exporting the storage handle would leave every caller responsible for that sequence.

## Rules

1. Make the working example simpler than the shortcut.
2. Reject forbidden imports in the build.
3. Give each durable value one writer.
4. Discover features by filename instead of editing a shared router.
5. Give each exception a scope, reason, approval and expiry date.

The [rules](skills/dunst/rules.md) explain the layout and the parts that need judgment.

## Skills

- [`dunst`](skills/dunst/SKILL.md) helps an agent design and review code in any repository. Copy the folder into your agent's skills. Then ask: "Can two requests sell the last unit?"
- [`dunstify`](skills/dunstify/SKILL.md) creates, migrates or maintains a Dunst project. Copy it beside `dunst`. It changes nothing before you approve a design.

## Evidence

In the [first study](lab/RESULTS.md), agents passed the same product checks in 10 of 12 attempts with either layout. It does not show a gain on large systems. The [experiments](EXPERIMENTS.md) describe how to test a rule.

Dunst draws on Lauren Tan's [All Code Is Slop (Except Mine)](https://ai.engineer/code/2026/talks/lauren-tan), TigerBeetle's [TigerStyle](https://github.com/tigerbeetle/tigerbeetle/blob/main/docs/TIGER_STYLE.md) and John Ousterhout's _A Philosophy of Software Design_.
