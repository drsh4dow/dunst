# Specification

These rules define Dunst across languages and stacks. See the [glossary](GLOSSARY.md) for terms and the [philosophy](PHILOSOPHY.md) for rationale. To implement the rules, use the [kit mapping](#shipped-kit-mapping) or [porting checklist](#porting-and-conformance-checklist).

## Conformance levels

- **Portable invariant (MUST).** Every conforming repository enforces it.
- **Current testable policy (SHOULD).** Apply this default unless an architecture decision or [paired trial](EXPERIMENTS.md) changes it.
- **Implementation binding.** The tools a particular stack uses to enforce the rules.
- **Adoption practice.** Optional techniques for migrating an existing repository.

## Five rules

1. **The conventional path requires fewer decisions than a shortcut.** Publish one layout map and provide one wrapper per nuanced API. Gates: Bans, Boundaries, Lint ceiling.
2. **Forbidden dependencies fail mechanically.** Enforce the [import rules](#layout-map-and-allowed-imports). Gates: Boundaries, Types.
3. **Every durable value has one obvious writer.** One client [serializes non-atomic writes](#ownership-and-write-serialization). Gates: Bans, Boundaries.
4. **New product work adds isolated files rather than branches in shared roots.** [Discover features](#discovery-and-registries) by reserved filename. Gates: Reserved files, Boundaries.
5. **Exceptions are narrow, explicit, and reviewed as architecture changes.** [Scope and date each override](#exceptions-and-suppressions). Enforce through Expiry, Ledger and Comments.

## Architecture, ownership, and dependencies

### Layout map and allowed imports

**Portable invariant.** Publish a layout map in `CODING_STANDARDS.md` showing paths, writers and allowed imports. Enforce the import rules mechanically.

Put all code for each execution target in a runtime directory named for that target. A runtime can import its own code and the `shared/` contract, never another runtime, even for types. With one runtime, use `src/` and omit `shared/`.

**Cross module boundaries only through edge files.** This applies to every import in the table, at every depth, even for types. Nested concepts have their own edge files.

| From                                                          | Allowed imports                                                |
| ------------------------------------------------------------- | -------------------------------------------------------------- |
| Contract (`shared/`, types and schemas only)                  | `shared/` only                                                 |
| Entry file (runtime root, wires registry and clients)         | Registry, features, `client/`, `primitives/`, `shared/`        |
| Registry (generated from reserved files)                      | Feature edge files only                                        |
| Feature (`features/<name>/`)                                  | Own files, other features, `client/`, `primitives/`, `shared/` |
| Reserved file (feature discovery point)                       | Same as its feature                                            |
| Client (`client/<name>/`)                                     | Own files, other clients, `primitives/`, `shared/`             |
| Primitives (`primitives/`)                                    | Own files only                                                 |
| Edge file (`index.ts`, `__init__.py`, `mod.rs` or equivalent) | Same as its folder                                             |
| Inner module (inside a feature, client or `primitives/`)      | Own files and what its parent may import                       |

Features, clients and primitives MUST NOT import the registry or entry file. Import cycles are forbidden.

Example: isolate the renderer and main process in separate runtime directories.

```text
electron-renderer/
	features/
	client/
	primitives/
electron-main/
	startup/
	notifications/
	update/
shared/
```

### Placement order

**Portable invariant.** For new or moved code, take the first match:

1. **Stateless, knows no feature or external system:** put it in `primitives/`.
2. **Writes a durable value or talks to an external system:** use the client in `client/` that already owns that value or system.
3. **Concept with its own interface:** create a module folder with an edge file and co-located tests.

Keep other product code in its feature. Export caller-facing symbols from the feature's edge file.

### Ownership and write serialization

**Portable invariant.** Give each durable value (file, stored row, setting or external record) one writer in `client/<name>/`. Expose writers and external adapters through named functions in the client's edge file. Parse external input with a schema at the program boundary and trust the typed value inside.

For non-atomic writes, such as rewriting a file in place, the owner MUST run **all reads and writes** through one in-order queue. No read may observe a partial write. See the [links store](templates/fixtures/typescript/sample/src/client/links-store/index.ts).

### Deep modules, locality, and the deletion test

**Portable invariant.** Prefer deep modules with small edge files over shallow layers split by technical kind. Keep code, tests and domain rules that change together in one owned folder.

Use these signals to find candidates for merges and folder splits:

- **Single importer.** If only one non-edge file imports a file, consider moving it behind that importer's interface.
- **Name-stem sibling.** If `x-y` sits beside `x`, consider folding it into `x` or a concept folder `x/`.
- **Hub.** A file imported by more than one-third of its folder's production files stays shared rather than forming a subgroup.
- **Concept count.** When splitting a wide folder, count a file and its test, fixture and scenario siblings as one concept.

Read the code and apply the **deletion test** before deciding. Imagine inlining the module. If its complexity vanishes, merge it into its callers. If it resurfaces across callers, keep it.

**Copy scan.** Check across modules for duplicate top-level definitions or repeated blocks of at least 30 tokens (`jscpd`). Consolidate real copies under one owner using the placement order.

## Discovery and registries

**Portable invariant.** Adding or removing a feature MUST NOT require hand edits to a shared registry or root router. Never edit a generated registry by hand. Choose one mechanism:

1. **Static typed discovery.** The compiler or bundler imports reserved files directly with full static typing and no registry file, as with Vite's `import.meta.glob`. Untyped runtime loaders such as Python's `importlib` hide types and import edges from static tools and do not qualify.
2. **Generated registry.** A deterministic generator scans `features/*/<reserved-file>`, sorts entries, formats the output with the repository formatter and writes the registry. On drift, `--check` MUST exit non-zero and identify the stale registry. Naming the reserved file and write command is a [diagnostic policy](#gate-diagnostics-and-self-tests).

## Bounded context

**Portable invariant.** Mechanically bound file size and directory width. Split by concept.

**Current testable policy.** Both gates read `size-limits.txt` at the repository root. Use `<path> <limit> <reason...>` with spaces between fields and none in paths.

- **File size.** At most 5,000 tokens per file (`ceil(bytes / 4)`). Skip binaries, files with the `linguist-generated` Git attribute and lockfiles (`package-lock.json`, `bun.lock`, `bun.lockb`, `yarn.lock`, `pnpm-lock.yaml`, `Cargo.lock`, `uv.lock`, `poetry.lock`, `go.sum`, `Gemfile.lock`, `composer.lock`).
- **Width.** At most 20 direct entries per folder under source roots, skipping gitignored paths.
- **Folder rule.** Turn an oversized file into a folder named for its concept. Export caller-facing symbols from the edge file and distribute parts by [placement order](#placement-order), never into suffixed siblings such as `report-utils.ts`. Group a wide folder's contents into concept folders with edge files.

## Subtraction

**Portable invariant.** Remove dead code, pass-through layers, stray Markdown and workaround comments. Express intent in names, types, assertions, tests, issues and commit bodies.

**Current testable policy.**

- **Comments.** Reject all comments in scanned source, including doc comments and inline suppression directives. Exempt only top-of-file license headers (`Copyright` or `SPDX-License-Identifier`), line-1 `#!` shebangs, language-required references (`/// <reference` in TypeScript) and linter config files.
- **Markdown.** Reject tracked and untracked non-ignored `.md` files outside `markdown-paths.txt`. Run `markdown.sh` from the repository root so `git ls-files` matches paths.
- **Dead code.** Enable in `gates` when a tool guarantees zero false positives at a documented strict flag (such as `vulture --min-confidence 100` or `cargo machete` with `rustc`).

## Gates, ceiling, bans, and exceptions

### Core and optional gates

Every repository exposes `gates` (local gates cheapest first, without tests) and `check` (`gates` followed by the test suite).

**Local portable invariants:**

- **Format:** source matches the formatter's output.
- **Types:** the strictest checker mode passes.
- **Boundaries:** imports obey runtime, layer, cycle and edge-file rules.
- **Bans:** no banned API spelling appears outside its owner.
- **Reserved files:** the generated registry matches the reserved files.
- **Tests:** the suite passes (`check` only).

**Local testable policies:**

- **[Lint ceiling](#lint-ceiling-and-ledger):** all enabled stable lints pass.
- **[Comments and Markdown](#subtraction):** no disallowed source comments, directives or Markdown paths.
- **[File size and Width](#bounded-context):** files and directories fit their caps.
- **[Expiry](#exceptions-and-suppressions):** no expired dates or dates over 90 days ahead.

**Optional gates:**

- **[Dead code](#subtraction)** (local): only with a strict flag guaranteeing zero false positives.
- **[Test value](#testing)** (CI only): new PR tests kill previously missed mutants.
- **UI properties** (CI only): generated web UI property checks pass.

The four portable scripts in `scripts/` are [`file-size.sh`](scripts/file-size.sh), [`width.sh`](scripts/width.sh), [`expiry.sh`](scripts/expiry.sh) and [`markdown.sh`](scripts/markdown.sh).

### Lint ceiling and ledger

**Current testable policy.** Enable every stable lint group and relevant plugin at error, including restriction groups. Leave unstable groups (nursery, preview) off.

The linter config is the **ledger**. Give every disabled or narrowed rule a one-line reason in one of three classes:

- **Collision.** No valid spelling satisfies two rules, or a rule and the formatter or compiler. Prove it with minimal fixtures in `templates/fixtures/<lang>/collisions/`.
- **Standing choice.** Keep line-count, function-length and statement-count lints off because the 5,000-token cap owns size. Keep complexity, nesting depth and parameter count on.
- **Explicit approval.** A repository-wide maintainer decision, such as disabling per-file copyright rules when `LICENSE` holds the notice.

### Bans

**Portable invariant.** Give each nuanced API one owner in `client/` or `primitives/`. Cover network transport, filesystem writes, environment variables, subprocesses, timers, clocks, locks and effect hooks. Mechanically reject every spelling outside the owner in that runtime. Identify the ban rule and site.

**Current testable policy.** Name the replacement function in each [ban diagnostic](#gate-diagnostics-and-self-tests).

### Exceptions and suppressions

**Portable invariant.** Scope each exception to one file or folder. Record it in `size-limits.txt` or the ledger with a concrete reason, maintainer approval and `until YYYY-MM-DD`.

**Current testable policy.** Exceptions last at most 90 days. [`scripts/expiry.sh`](scripts/expiry.sh) rejects expired dates and dates more than 90 days ahead. Inline suppression directives fail the Comments gate. Disguised spellings such as `const oneNote = 1` or `Bun.env` for a banned `process.env` are suppressions and MUST be rejected.

### Gate diagnostics and self-tests

**Portable invariant.** On failure each gate exits non-zero and names the violated rule and site. Test each gate against negative fixtures outside scanned paths.

**Current testable policy.** Name the remedy in each diagnostic: owner, edge file, folder rule, command or replacement function. For fixed compiler codes such as rustc's `E0603`, map each code to its remedy in `CODING_STANDARDS.md`. The [paired pilot](EXPERIMENTS.md#what-the-pilot-compares) compares this default with terse rejections.

## Testing

**Portable invariant.** Assert observable behavior through entry or edge files, never internal helpers. Delete tests of absorbed shallow modules once interface tests cover the deepened module.

Choose the test boundary by dependency:

- **In-process code:** test through the merged interface.
- **Local stand-in** (such as an embedded database): test directly, without a public port.
- **Remote service you own or third-party service:** add an interface port once two adapters exist (production in `client/`, in-memory or fake in tests).

**Test value (optional CI).** Run mutation testing on changed files. Fail if a newly added test kills no mutant missed by existing tests.

## Adoption mechanisms

Keep adoption tools outside runtime code and independent of any agent orchestrator.

- **Exemplar first.** Build one example for each recurring part of the layout, such as a feature or client, before migrating other files.
- **Behavior pinning.** Review `.scenario` files first: they can execute shell commands and read files. Use [`scripts/pin.ts`](scripts/pin.ts) to `record` CLI, HTTP and file outputs before refactoring and `compare` afterward.
- **Monotonic baselines.** Use native baselines or a budget script (`tools/budget.ts`, `tools/budget.py` or `xtask/src/bin/budget.rs`). `record` only lowers counts. `check` fails on increases and unrecorded decreases. At zero, `finish` deletes baselines and restores raw gates. Use `baseline` lines in `size-limits.txt` for size and width.

**Cold-agent probes.** Give an agent with no prior context a one- or two-sentence product request naming no files or rules. Check its diff against all five criteria:

1. Paths match the layout map and the feature uses the reserved filename.
2. The change matches the exemplar and includes an interface test.
3. No shared file changed by hand.
4. All gates and new tests pass without suppressions or exceptions.
5. Every gate failure was fixed at its cause, without workarounds.

## Shipped kit mapping

Each reference kit uses the four portable scripts in `tools/` and is tested against a sample app in `templates/fixtures/<language>/sample/`.

### TypeScript

`templates/typescript` · `links-api` HTTP server · `bun run gates` or `bun run check`

- **Layout:** root `src/`, entry `src/index.ts`, edge `index.ts`, sample client `src/client/links-store/index.ts`.
- **Discovery:** `bun tools/registry.ts` maps `src/features/<name>/route.ts` to `src/registry.ts`.
- **Format, lint and types:** `oxfmt --check`, `oxlint` (`oxlint.config.ts`: `typeAware` and `typeCheck` options, `anti-slop` plugins). `tsconfig.json` checks unused locals and parameters.
- **Boundaries:** `depcruise src --output-type err-long` (`.dependency-cruiser.json`: `edge-file`, `no-circular`).
- **Bans and comments:** `tools/bans.ts` plus `rules/no-import-meta-env.yml`; `ast-grep` checks `rules/no-comments.yml` on `src`.
- **Gate tests:** `tools/gates.test.ts`.

### Python

`templates/python` · `tallies` CLI · `make gates` or `make check`

- **Layout:** root `src/app/`, entry `src/app/__main__.py`, edge `__init__.py` with `__all__`, sample client `src/app/client/tallies/_store.py`.
- **Discovery:** `uv run python tools/registry.py` maps `src/app/features/<name>/_command.py` to `src/app/registry.py`.
- **Format, lint and types:** `uv run ruff format --check .`, `uv run ruff check .` (`ALL` in `pyproject.toml`), `uv run basedpyright` (`typeCheckingMode = "all"`).
- **Boundaries:** `uv run lint-imports` (`.importlinter`) and the Makefile check for the `_` prefix on inner modules.
- **Bans and comments:** Ruff `TID251` and `per-file-ignores`; `ast-grep` checks `rules/no-comments.yml` on `src tests tools`.
- **Dead code:** `uv run vulture src --min-confidence 100`.
- **Gate tests:** `tests/test_gates.py`.

### Rust

`templates/rust` · `notes` CLI · `just gates` or `just check`

- **Layout:** root `src/`, entry `src/main.rs`, edge `mod.rs` with `pub(crate) use`, sample client `src/client/notes_file/store.rs`.
- **Discovery:** `cargo run --quiet --package xtask --bin registry` maps `src/features/<name>/mod.rs` to `src/features/mod.rs`.
- **Format and lint:** `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings` (`[workspace.lints]` in `Cargo.toml`).
- **Boundaries:** plain `mod` keeps inner modules private (`rustc` `E0603`). `ast-grep` checks `boundaries.yml` on `src xtask`.
- **Bans and comments:** `clippy.toml` with allowlisted file `#![expect(...)]`; `ast-grep` checks `no-comments.yml` on `src xtask`.
- **Dependencies:** `cargo machete`, `cargo deny --offline check`.
- **Gate tests:** `xtask/tests/gates/`.

## Porting and conformance checklist

1. **Map the layout.** Identify the build source root and edge file or public module exports. Write the map in `CODING_STANDARDS.md` and name `check` and `gates` in `AGENTS.md`.
2. **Implement [discovery](#discovery-and-registries).** Use typed static discovery when supported, otherwise a deterministic, formatted generator with `--check`.
3. **Pin the formatter and strictest type checker.** If two checkers exist, run both in strictest mode on a sample and choose the stricter one.
4. **Build the [lint ceiling and ledger](#lint-ceiling-and-ledger).** Include inner plugin switches at error. Record standing choices and prove collisions with minimal fixtures.
5. **Enforce [boundaries](#layout-map-and-allowed-imports) at every depth.** Prefer a resolved import graph checker, or pair compiler visibility with `ast-grep` import rules. Prove with a fixture three folders deep that importing past an edge fails.
6. **Implement [bans](#bans).** Cover every spelling outside each owner and name the replacement in diagnostics under the default policy.
7. **Check [comments](#subtraction).** Inspect comment and docstring tree-sitter kinds with `ast-grep run --pattern '// x' --lang <language> --debug-query=cst .`. Reject all comments except top-of-file license headers and line-1 shebangs.
8. **Install the [four portable scripts](#core-and-optional-gates)** in `tools/`. Add `size-limits.txt` and `markdown-paths.txt`. Run `expiry.sh` on `size-limits.txt` and every exception config. Run `markdown.sh` from the repository root.
9. **Check dead code** only with a documented strict flag guaranteeing zero false positives.
10.   **Test each gate** with a negative fixture. Verify it fails with the expected message.
11.   **Expose `gates` and `check`.** Run mechanical gates cheapest first, then tests in `check` only.
12.   **Add [monotonic baselines](#adoption-mechanisms) for legacy repositories.** Use native baselines or implement `record`, `check` and `finish`.
13.   **Run one cold-agent probe per recurring part of the layout.** Fix gate, message or exemplar faults exposed by the [five criteria](#adoption-mechanisms).
