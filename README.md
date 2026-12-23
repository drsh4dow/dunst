# Dunst

**Make the right change the easiest one to copy.**

Dunst is a software engineering framework for people and coding agents. Give each change a home, an example to copy and a check that catches the shortcut.

## What that looks like

Checkout and bulk orders can both see the last item before either deducts it. Give inventory one atomic operation, `Stock.reserve`. Keep storage private and reject imports that bypass inventory. Race two orders for the last item: one succeeds, one gets a shortage, and zero remain.

## How it works

1. Make the working example simpler than the shortcut.
2. Fail the build on forbidden imports.
3. Give each stored value one writer responsible for ordering and recovery.
4. Discover features by filename instead of editing a shared router.
5. Give exceptions a scope, reason, approval and expiry date.

## Try it on your next change

Give any agent the [design guide](skills/dunst/SKILL.md) and a request like this. No installation or migration required.

> Review the checkout change from request to database. What mistake could another feature copy and still pass our tests? Show me the smallest fix and a test that catches it.

For repeat use, [install the standalone skill](DISTRIBUTION.md#use-the-agent-skills).

## Adopt Dunst across a project

Ask **dunstify create**: "Build an inventory CLI with checkout". Expect a layout, writers, checks, models, and first feature. Nothing changes before approval. With the stack open, Create proposes [Blood](adoption/blood.md) on Linux x86-64. Blood is pre-alpha. For stable compatibility, unsupported targets, or production reliance on its unaudited crypto or TLS, expect a compatible alternative. Explicit choices and existing stacks take precedence.

[Build the native CLI](adoption/workspace.md) for any kit. Run `dunst prepare` and `dunst check:cold` in the project.

- **Existing project:** [Capture behavior](adoption/pins.md), then [block new violations](adoption/gates.md) while removing old ones.
- **New project:** [Apply a kit](DISTRIBUTION.md#apply-a-kit) for [Blood](adoption/blood.md), [TypeScript](adoption/typescript.md), [Python](adoption/python.md) or [Rust](adoption/rust.md). For [another language](adoption/other.md), use the [porting checklist](SPECIFICATION.md#porting-and-conformance-checklist).
- **Effect app:** [Run the Alchemy example](adoption/alchemy.md) where a human and a scripted agent compete for the last item.
- **Agent-led adoption:** Install [dunstify](skills/dunstify/SKILL.md) separately and ask it to **create** or **migrate** a project. It waits for design approval before implementation. If your agent lacks [worktree or worker support](DISTRIBUTION.md#use-the-agent-skills), follow the guides above instead.
- **Already adopted Dunst?** Ask for [dunstify maintain](DISTRIBUTION.md#maintain-an-adopted-project) to repair local drift or review an upstream update without repeating migration.

[Run the acceptance journeys](.pi/skills/verify-dunst/features/README.md).

## Learn more

[Philosophy](PHILOSOPHY.md) · [Specification](SPECIFICATION.md) · [Glossary](GLOSSARY.md) · [Installation and upgrades](DISTRIBUTION.md) · [Contributing](CONTRIBUTING.md)

## Evidence

In the [first study](lab/RESULTS.md), agents passed the same product checks in 10 of 12 attempts per layout (conventional and Dunst). In a separate trial, more changes followed the rules with a short layout guide, but it missed adoption criteria. The [experiments](EXPERIMENTS.md) don’t establish a performance gain on large systems.

## Influences

- Lauren Tan, [“All Code Is Slop (Except Mine)”](https://ai.engineer/code/2026/talks/lauren-tan) — Dune’s five rules, contributor model and trust pyramid.
- TigerBeetle, [TigerStyle](https://github.com/tigerbeetle/tigerbeetle/blob/main/docs/TIGER_STYLE.md) — ordered priorities, bounded work and assertions.
- John Ousterhout, _A Philosophy of Software Design_ — simple interfaces that hide complex decisions.
