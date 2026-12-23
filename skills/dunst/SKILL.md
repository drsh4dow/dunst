---
name: dunst
description: Deep-module design, implementation, refactoring and code review in any repository, even without prior Dunst adoption. Use for code placement, seams and interfaces, durable state, external integrations, invariants and resource limits, interface tests, gates or lint exceptions.
---

# Dunst

Design **deep modules**: a lot of behaviour behind a small interface, placed at a clean seam, testable through that interface. Use this language and these principles wherever code is being designed or restructured. The aim is leverage for callers, locality for maintainers, and testability for everyone.

Keep the project's language and stack. A design review does not authorize adoption, installation, or migration. For a reservation review, trace all writers and retries through the same atomic operation.

Prioritize correctness and safety, then simplicity, changeability, agent efficiency and feedback speed.

## 1. Trace before editing

Read the project's `AGENTS.md` and the nearest example. If the repository uses Effect, read the installed Effect guide before writing Effect code.

Trace one request from entry to observable effect. Identify the mistake that could pass checks and get copied, and change the design to prevent it.

## 2. Place the change

Map responsibilities to the repository's own names. Take the first match:

1. Stateless, independent of features and external systems: `primitives/`.
2. Durable state or external system: one owner in `client/<name>/`. Route every writer through it. For non-atomic writes, serialize reads and writes together in one queue.
3. Concept with its own interface: a module folder with one public entry point (**edge**) and adjacent tests.
4. Other product behavior: `features/<name>/`. Prefer discoverable files over shared switches, and regenerate registries instead of editing them by hand.

Import only through public edges, even for types. Isolate runtimes; share cross-runtime contracts only through `shared/`. Move affected callers and delete obsolete paths. Honor explicit contracts, follow these rules instead of poor precedents, and leave unrelated code untouched.

## 3. Shape the module

Give callers an operation, not a protocol. Keep ordering, failure handling and policy behind the edge whenever inlining would spread them across callers. An **interface** is everything a caller must know to use the module correctly: the type signature, but also invariants, ordering constraints, error modes, required configuration, and performance characteristics. Each module exposes its external **seam** through one public **edge** file.

- **The deletion test.** Imagine deleting the module. If complexity vanishes, it was a pass-through. If complexity reappears across N callers, it was earning its keep.
- **The interface is the test surface.** Callers and tests cross the same seam. If you want to test _past_ the interface, the module is probably the wrong shape.
- **One adapter means a hypothetical seam. Two adapters means a real one.** Don't introduce a seam unless something actually varies across it.

Validate external input on entry and assert internal invariants. Bound every introduced resource or unit of work and define what happens at the limit. Test observable outcomes through the public edge or entry, including interrupted writes, concurrency and cancellation where relevant.

For example, replace two endpoints' stock checks and writes with one atomic `inventory.reserve(item, quantity)`. Race two requests for the last unit: one succeeds, one gets "out of stock" and zero remain.

When a dependency has a local stand-in, test it directly. For a remote service, expose a port once the production and test adapters exist.

## 4. Verify gates and lint

Block any remaining shortcut with types or a gate that exits non-zero and names the rule, site and fix. For a new, changed or problematic gate, pair the targeted failing fixture (outside scanned paths) with an idiomatic example that must pass.

Review aliases, extra layers, obscure expressions and reordering introduced solely for lint. Choose a clear, compliant fix. When none fits, keep the rule on, report the code and diagnostic, and seek explicit approval for the narrowest change to the linter configuration.

In review, show the failing case and where to fix it. After edits, run the repository's own check command and name the regression test. If the project has Dunst installed, that command includes `dunst lint`. After you add or remove a feature, run `dunst lint --fix`. Report any blocked check or pending approval.

## References

- For the layout, allowed imports, size caps, bans, exceptions, test rules or trade-offs, read [rules](rules.md).
- Before merging modules, splitting a wide folder or looking for copies, read [structural signals](signals.md).
