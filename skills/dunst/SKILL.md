---
name: dunst
description: Design, implement or review changes in a Dunst codebase. Use for module boundaries, feature placement, durable state, interfaces, tests and architecture decisions, or when asked to apply Dunst principles.
---

# Dunst

Make the locally obvious change the globally correct change. Imagine the next contributor sees only the request and the two nearest files. What will they copy? What invariant could they break while satisfying that request? Make the safe path the one they will find first.

## Load the design before deciding

Resolve these paths from this skill’s directory, not the current project. Read all three bundled documents in full:

1. [Philosophy](framework/PHILOSOPHY.md) — the contributor model and why the priorities are ordered.
2. [Glossary](framework/GLOSSARY.md) — the meaning of the architectural terms.
3. [Specification](framework/SPECIFICATION.md) — the full architecture, dependency rules, discovery, gates, exceptions and test strategy.

Read the target's `AGENTS.md`, `CODING_STANDARDS.md` and nearest working example. Map the terms to that repository's actual names. Distinguish a portable invariant from a current policy, a stack binding and an adoption practice. A missing document in the installation is a setup problem, not permission to guess a rule.

## Shape the change

Resolve trade-offs in order: correctness and safety, simplicity, changeability, agent efficiency, then fast feedback. If a shortcut conflicts with a higher priority, show the conflict and choose the smallest change that preserves it.

- **Trace ownership first.** Follow the request from its entry point to the observable result. Locate every read and write of affected durable state. Keep one writer. For example, a second command updating an existing store calls the store's public operation; it doesn't open the file itself. If writes are non-atomic, serialize reads with writes in that owner.
- **Place by responsibility.** Apply the specification's placement order and the local layout map. Keep a change in one feature where possible. Add the reserved file and run the project's generator when required. Review the generated diff rather than hand-editing a shared registry.
- **Design the caller's view.** Include errors, ordering and invariants in what a caller must learn. Hide the decisions that change together behind a small interface. Apply the deletion test: if removing a layer makes complexity disappear, fold it away; if the complexity spreads among callers, keep it behind that boundary.
- **Check the next edit.** Use the [shallow-module signals](framework/adoption/SHALLOW-SIGNALS.md) to investigate a split or merge and the [copy scan](framework/adoption/COPY-SCAN.md) when logic may have multiple homes. Read the candidates before deciding. A count is not a design decision.
- **Verify through the interface.** Test the requested outcome, failure behavior and existing contracts. For a new invariant, demonstrate a plausible violation fails. Run the repository's checks. Fix the cause of a failure instead of bypassing a gate. Report any unverified behavior or exception requiring approval.

## Scope

Apply this reasoning to the requested work. Outside an adopted Dunst repository, use the existing conventions for layout, tooling and tests. Keep the design benefits without imposing Dunst directories, gates, caps or a migration. If the project claims Dunst but its map is missing or contradictory, identify the gap and avoid unrelated moves.

Creating or migrating a repository is a separate user decision. Do not start `dunstify` from this skill.
