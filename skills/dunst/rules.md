# Dunst rules

`dunst lint` checks what a tool can check and prints the rule, the place and the fix. This page explains what the rules mean and covers the parts that need judgment.

## Priorities

When two goals conflict, the higher one wins:

1. **Correctness and safety.** Validate at the boundary. One owner per stored value. Bound the work and say what happens at the limit.
2. **Simplicity.** Remove states, dependencies and layers unless that spreads complexity across callers.
3. **Changeability.** Code that changes together sits together behind a small interface.
4. **Agent efficiency.** Small files and examples. The right change is easier to copy than the shortcut.
5. **Fast feedback.** Cheap checks first. Move a slow check to CI before you weaken it.

To enforce a decision, first remove the bad choice. Next use visibility, types or a static check. Write prose only for what those cannot express.

## Five rules

1. Make the working example simpler than the shortcut.
2. Reject forbidden imports in the build.
3. Give each durable value one writer.
4. Discover features by filename. Do not edit a shared router.
5. Review an exception as an architecture change, with a scope, reason, approval and expiry date.

## Layout

| Noun | Place | Holds | May import |
| --- | --- | --- | --- |
| Entry | runtime root | startup, wiring | registry, features, clients, primitives, `shared/` |
| Registry | beside the entry | the generated feature list | feature edges |
| Feature | `features/<name>/` | one unit of product work, found by its reserved filename | features, clients, primitives, `shared/` |
| Client | `client/<name>/` | the only writer of a durable value, or the only adapter to an outside system | clients, primitives, `shared/` |
| Primitives | `primitives/` | stateless code that knows no feature or outside system | itself |
| Contract | `shared/` | types and schemas used by several runtimes | itself |

A folder's **edge** is its public file: `edge.blood`, `index.ts`, `__init__.py` or `mod.rs`. Import another folder only through its edge, at every depth, even for types. No cycles.

With several runtimes, give each its own source folder. They share code only through `shared/`. With one runtime, use `src/` and no `shared/`.

If a framework builds its API from a domain model, treat that package as a contract. Clients import the API and value schemas, never the model. Everything reachable from the API must be safe to ship to a client.

**Placement.** Take the first match: stateless code goes to `primitives/`; a durable write or outside system goes to its owning client; a concept with its own interface becomes a module folder with an edge and tests; the rest belongs to its feature.

## Durable values

A durable value outlives the process: a file, row, setting or external record. Its client exports operations, never a handle. If a write is not atomic, send reads and writes through one queue so that no reader sees half of it.

Parse input at the edge and trust the type inside.

## Modules

- **Deletion test.** Imagine inlining the module. If the complexity disappears, merge it. If it spreads to the callers, keep it.
- **Folder rule.** When a file is too large or a folder too wide, split it by concept into folders with edges. Do not add siblings such as `report-utils.ts`.
- Before you merge or split, read [structural signals](signals.md).

## Discovery

Adding a feature must not require a hand edit to a shared file. Either generate the registry with `dunst lint --fix`, or use discovery that the compiler or bundler types, such as Vite's `import.meta.glob`. Runtime loaders such as `importlib` hide import edges and do not count.

## Size

`dunst lint` caps files at 5,000 tokens (`bytes / 4`) and source folders at 20 entries. `size-limits.txt` holds exceptions, one per line: `<path> <limit> <reason>, until YYYY-MM-DD`.

## Comments and Markdown

Put intent in names, types, assertions, tests and commit messages. Source comments fail, apart from license headers, shebangs, required language references and linter configuration. List each allowed Markdown path in `markdown-paths.txt`.

## Bans

Some APIs are easy to misuse: network calls, file writes, environment variables, subprocesses, timers, clocks and locks. Give each one owner in `client/` or `primitives/` and reject it everywhere else, in every spelling. The message names the function to call instead.

## Lint ceiling

The project runs its own linter with every stable rule on as an error. The linter config records a one-line reason for each rule that is off or narrowed. Valid reasons:

- **Collision.** No spelling satisfies both rules, or the rule and the formatter. Prove it with a minimal file.
- **Standing choice.** Another check owns the limit. The token cap replaces line and statement counts.
- **Approval.** A maintainer decided it for the whole repository.

Prefer a clear fix that passes. If the only fix hides the intent, keep the rule on, report the code and the message, and ask for the narrowest change. An alias, extra layer or reordering that exists only to pass a lint rule is a suppression.

## Exceptions

An exception covers one file or folder and records a reason, a maintainer's approval and an `until` date at most 90 days ahead.

## Tests

- Test through an edge or the running program, never an inner helper.
- Test a local stand-in, such as an embedded database, directly. Add a port for a remote service once the production and test adapters both exist.
- For durable values, cover interrupted writes, concurrent callers and retries.
- List each test file or required proof in `required-tests.txt`. `dunst lint` fails if native discovery no longer finds one.
- For a new check, keep one example that must fail and one normal example that must pass.

## Finite proofs

In Blood, model a decision whose interleavings matter: a reservation, a publication or a decreasing budget. Write the model independently of the code. Explore every reachable state, check that the implementation agrees, and keep a mutant that must fail. Accept only `.Proved`. A finite proof says nothing about liveness or the operating system, so test real processes and restarts as well.
