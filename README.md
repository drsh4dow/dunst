# Dunst

**Make the right change the easiest one to copy.**

Dunst is a software engineering framework for people and coding agents. Give each change a home, an example to copy and a check that catches the shortcut.

## What that looks like

An agent adding bulk orders copies this stock check from checkout:

```text
if stock.available(item) >= quantity:
    stock.deduct(item, quantity)
```

Both features can see the last item before either deducts it. Give inventory one atomic operation instead:

```text
result = inventory.reserve(item, quantity)
```

Switch both callers. Keep storage private and reject imports that bypass inventory. Race two orders for the last item: one succeeds, one gets “out of stock” and zero remain. Either caller is now safe to copy.

## How it works

1. Make the working example simpler than the shortcut.
2. Fail the build on forbidden imports.
3. Give each stored value one writer responsible for ordering and recovery.
4. Discover features by filename instead of editing a shared router.
5. Give exceptions a scope, reason, approval and expiry date.

## Try it on your next change

Give any agent the [design guide](skills/dunst/SKILL.md) and a request like this. No installation or migration required.

> Review the checkout change from request to database. What mistake could another feature copy and still pass our tests? Show me the smallest fix and a test that catches it.

If your agent supports [skills](https://skills.sh), install `dunst` for everyday design, implementation and review:

```sh
npx skills add drsh4dow/dunst --skill dunst --gitignore
```

## Adopt Dunst across a project

[Turbo](adoption/turbo.md) runs native checks by default, even for one application. Choose native-only explicitly and keep equivalent coverage.

- **Existing project:** [Capture behavior](adoption/pins.md), then [block new violations](adoption/gates.md) while removing old ones.
- **New project:** [Apply a kit](DISTRIBUTION.md#apply-a-kit) for [TypeScript](adoption/typescript.md), [Python](adoption/python.md) or [Rust](adoption/rust.md). For [another language](adoption/other.md), use the [porting checklist](SPECIFICATION.md#porting-and-conformance-checklist).
- **Effect app:** [Run the Alchemy example](adoption/alchemy.md) where a human and a scripted agent compete for the last item.
- **Agent-led adoption:** Install [dunstify](skills/dunstify/SKILL.md) separately and ask it to **create** or **migrate** a project. It waits for design approval before implementation. If your agent lacks [worktree or worker support](DISTRIBUTION.md#use-the-agent-skills), follow the guides above instead.
- **Already adopted Dunst?** Ask for [dunstify maintain](DISTRIBUTION.md#maintain-an-adopted-project) to repair local drift or review an upstream update without repeating migration.

```sh
npx skills add drsh4dow/dunst --skill dunstify --gitignore
```

## Learn more

[Philosophy](PHILOSOPHY.md) · [Specification](SPECIFICATION.md) · [Glossary](GLOSSARY.md) · [Installation and upgrades](DISTRIBUTION.md) · [Contributing](CONTRIBUTING.md)

## Evidence

In the [first study](lab/RESULTS.md), agents passed the same product checks in 10 of 12 attempts per layout (conventional and Dunst). In a separate trial, more changes followed the rules with a short layout guide, but it missed adoption criteria. The [experiments](EXPERIMENTS.md) don’t establish a performance gain on large systems.

## Influences

- Lauren Tan, [“All Code Is Slop (Except Mine)”](https://ai.engineer/code/2026/talks/lauren-tan) — Dune’s five rules, contributor model and trust pyramid.
- TigerBeetle, [TigerStyle](https://github.com/tigerbeetle/tigerbeetle/blob/main/docs/TIGER_STYLE.md) — ordered priorities, bounded work and assertions.
- John Ousterhout, _A Philosophy of Software Design_ — simple interfaces that hide complex decisions.
