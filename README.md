# Dunst

**Make the right change the easiest one to copy.**

Dunst is a software engineering framework for humans and coding agents. It gives each change a place to go, an example to follow and a check that catches the wrong shortcut. You can use it in any codebase, with any agent, one change at a time.

## What that looks like

Suppose checkout and a new bulk order feature both need to reserve stock. The agent building bulk orders finds this in checkout and copies it:

```text
if stock.available(item) >= quantity:
    stock.deduct(item, quantity)
```

Both requests can see the last item before either deducts it. Instead, give inventory one operation that checks and reserves stock atomically. Both features call it:

```text
result = inventory.reserve(item, quantity)
```

Now make that the only path. Keep the storage code private to inventory. Reject imports that bypass it. Test two simultaneous orders for the last item: one succeeds, one gets “out of stock” and zero remain.

The next feature can copy either caller without knowing how inventory handles concurrency.

## How it works

1. **Make the usual path the simplest.** Show where code belongs and give contributors a working example.
2. **Check dependencies automatically.** Fail the build when a caller reaches past a module’s public interface.
3. **Give each stored value one writer.** Let that owner handle ordering, failures and recovery.
4. **Add features locally.** Discover features from their files instead of editing a shared router every time.
5. **Make exceptions temporary.** Record the scope, reason, approval and expiry date.

## Try it on your next change

Give your agent the [design guide](skills/dunst/SKILL.md) and a request like this:

> Review the checkout change. Trace it from the request to the database. What mistake could another feature copy and still pass our tests? Show me the smallest fix and a test that would catch it.

No installation or repository migration is required. If your agent supports [skills](https://skills.sh), install `dunst` for everyday design, implementation and review:

```sh
npx skills add drsh4dow/dunst --skill dunst --gitignore
```

## Adopt Dunst across a project

- **Existing project:** [Capture current behavior](adoption/pins.md), then [introduce checks](adoption/gates.md) that prevent new violations while you remove old ones.
- **New project:** [Start from a kit](DISTRIBUTION.md#apply-a-kit) for [TypeScript](adoption/typescript.md), [Python](adoption/python.md) or [Rust](adoption/rust.md). For [another language](adoption/other.md), use the [porting checklist](SPECIFICATION.md#porting-and-conformance-checklist).
- **Agent-led setup or migration:** Install [dunstify](skills/dunstify/SKILL.md) separately. Ask for it explicitly. It stops for design approval before implementation. If your agent lacks [worktree or worker support](DISTRIBUTION.md#use-the-agent-skills), follow the guides above instead.

```sh
npx skills add drsh4dow/dunst --skill dunstify --gitignore
```

## Learn more

[Philosophy](PHILOSOPHY.md) · [Specification](SPECIFICATION.md) · [Glossary](GLOSSARY.md) · [Installation and upgrades](DISTRIBUTION.md) · [Contributing](CONTRIBUTING.md)

## Evidence

In the [first study](lab/RESULTS.md), agents passed the same set of product checks in 10 of 12 attempts with a conventional layout and 10 of 12 with Dunst. In a separate comparison, more changes followed the rules with a short layout guide, but the guide didn’t meet the criteria for adoption. The [experiments](EXPERIMENTS.md) don’t establish a performance gain on large systems.

## Influences

- Lauren Tan, [“All Code Is Slop (Except Mine)”](https://ai.engineer/code/2026/talks/lauren-tan) — Dune’s five rules, contributor model and trust pyramid.
- TigerBeetle, [TigerStyle](https://github.com/tigerbeetle/tigerbeetle/blob/main/docs/TIGER_STYLE.md) — ordered priorities, bounded work and assertions.
- John Ousterhout, _A Philosophy of Software Design_ — simple interfaces that hide complex decisions.
