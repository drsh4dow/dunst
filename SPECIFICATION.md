# Specification

[Glossary](GLOSSARY.md) · [Philosophy](PHILOSOPHY.md) · [Kit mapping](#shipped-kit-mapping) · [Porting checklist](#porting-and-conformance-checklist)

## Conformance levels

- **MUST: portable invariant.** Required in every stack.
- **SHOULD: current testable policy.** Default unless changed by architecture decision or [paired trial](EXPERIMENTS.md).
- **Implementation binding.** Stack-specific enforcement tools.
- **Adoption practice.** Optional migration technique.

## Five rules

1. **Make the conventional path require fewer decisions than a shortcut:** one layout map, one wrapper per nuanced API. Gates: Bans, Boundaries, Lint ceiling.
2. **Reject [forbidden imports](#layout-map-and-allowed-imports) mechanically.** Gates: Boundaries, Types.
3. **Give each durable value [one writer](#ownership-and-write-serialization).** Gates: Bans, Boundaries.
4. **[Discover features](#discovery-and-registries) by filename, not branches in shared roots.** Gates: Reserved files, Boundaries.
5. **Review [scoped, dated exceptions](#exceptions-and-suppressions) as architecture changes.** Enforce through Expiry, Ledger and Comments.

## Architecture, ownership, and dependencies

### Layout map and allowed imports

**MUST.** Map paths, writers and allowed imports in `CODING_STANDARDS.md`. Enforce imports mechanically.

Put each target's code in a runtime directory named for it. Import only within that runtime or from `shared/`, never across runtimes. For one runtime, use `src/` without `shared/`.

If a framework constructs its API from a pure domain model, map that package as a shared contract. Clients may import only the API and value schemas, not the model directly. Everything reachable from the API must be safe to ship to clients. Keep credentials, live adapters and persistence in the owning runtime.

**Cross boundaries only through edge files.** Nested concepts have their own edges. All rules apply at every depth, even for types.

| From                                                      | Allowed imports                                                |
| --------------------------------------------------------- | -------------------------------------------------------------- |
| Contract (`shared/`, types, schemas and API declarations) | `shared/` only                                                 |
| Entry file (runtime root)                                 | Registry, features, `client/`, `primitives/`, `shared/`        |
| Registry                                                  | Feature edge files only                                        |
| Feature (`features/<name>/`), including reserved file     | Own files, other features, `client/`, `primitives/`, `shared/` |
| Client (`client/<name>/`)                                 | Own files, other clients, `primitives/`, `shared/`             |
| Primitives (`primitives/`)                                | Own files only                                                 |
| Edge file (`edge.blood`, `index.ts`, `__init__.py`, `mod.rs`)     | Same as its folder                                             |
| Inner module                                              | Own files and what its parent may import                       |

No cycles. Features, clients and primitives cannot import the registry or entry file.

Example with two runtimes:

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

**MUST.** Place new or moved code by first match:

1. Stateless and independent of features and external systems: `primitives/`.
2. Durable write or external interaction: reuse the owning client in `client/`.
3. Concept with its own interface: module folder with edge file and tests.
4. Other product code: its feature. Export public symbols through the feature edge.

### Ownership and write serialization

**MUST.** Give each durable value (file, row, setting or external record) one writer in `client/<name>/`. Expose writers and external adapters as named functions through the client edge. Parse external input against a schema at the program boundary; trust typed values inside.

For non-atomic writes (e.g. in-place rewrites), the owner routes **all reads and writes through one in-order queue**. No read may see a partial write. See the [links store](templates/fixtures/typescript/sample/src/client/links-store/index.ts).

### Deep modules, locality, and the deletion test

**MUST.** Prefer deep modules with small edges over technical layers. Keep code, tests and rules that change together in one owned folder. Inspect before grouping:

- **Single importer:** consider hiding a file behind its sole non-edge importer.
- **Name-stem sibling:** consider folding `x-y` into adjacent `x` or `x/`.
- **Hub:** keep a file shared if more than one-third of its folder's production files import it.
- **Concept count:** when splitting, count a file with its tests, fixtures and scenarios as one concept.

**Deletion test.** Read the code. Would inlining make complexity disappear? Merge. Would it spread across callers? Keep the module.

**Copy scan.** Find duplicate top-level definitions or repeated blocks of at least 30 tokens across modules (`jscpd`). Consolidate real copies under one owner by placement order.

## Discovery and registries

**MUST.** Add or remove features without hand-editing a shared registry or root router. Never hand-edit generated registries. Choose one:

1. **Static typed discovery.** Compiler or bundler imports reserved files directly with full static typing, no registry file (e.g. Vite's `import.meta.glob`). Untyped runtime loaders such as Python's `importlib` hide import edges and don't qualify.
2. **Generated registry.** Deterministically scan `features/*/<reserved-file>`, sort, format with the repository formatter and write. On drift, `--check` exits non-zero and names the stale registry. The [diagnostic policy](#gate-diagnostics-and-self-tests) adds the reserved filename and write command.

## Bounded context

**MUST.** Mechanically cap file size and directory width. Split by concept.

**SHOULD.** Both gates read root `size-limits.txt`: `<path> <limit> <reason...>` (space-separated, no spaces in paths).

- **File size.** At most 5,000 tokens per file (`ceil(bytes / 4)`). Skip binaries, files with the `linguist-generated` Git attribute and lockfiles (`package-lock.json`, `package.lock`, `yarn.lock`, `pnpm-lock.yaml`, `Cargo.lock`, `uv.lock`, `poetry.lock`, `go.sum`, `Gemfile.lock`, `composer.lock`).
- **Width.** At most 20 direct entries per folder under source roots, skipping gitignored paths.
- **Folder rule.** Turn an oversized file into a folder named for its concept. Group wide folders' contents by concept. Export public symbols through edges. Split by [placement order](#placement-order), never into suffixed siblings like `report-utils.ts`.

## Subtraction

**MUST.** Remove dead code, pass-through layers, stray Markdown and workaround comments. Express intent in names, types, assertions, tests, issues and commit bodies.

**SHOULD.**

- **Comments.** Reject all scanned source comments, including docs and inline suppressions. Exempt only top-of-file license headers (`Copyright` or `SPDX-License-Identifier`), line-1 `#!` shebangs, required language references (`/// <reference` in TypeScript) and linter configs.
- **Markdown.** Run `dunst gates` from the repository root. Reject tracked and non-ignored untracked `.md` files outside `markdown-paths.txt`.
- **Dead code.** Enable locally only with a documented strict flag guaranteeing zero false positives (e.g. `vulture --min-confidence 100` or `cargo machete` with `rustc`).

## Gates, ceiling, bans, and exceptions

### Core and optional gates

**MUST.** A linked worktree can start work offline after primary preparation. Share only immutable inputs. Isolate installations, build output and temporary state. Verify the selected runtime, dependency pins and actual source and test discovery before handoff.

**MUST.** Run the compiled Blood CLI. `dunst prepare` provisions dependencies. `dunst verify-workspace` compares Git-visible files, native discovery, and the resolved plan with reviewed expectations. `dunst dev` covers affected dependents and falls back to full checks on uncertainty. `dunst gates` runs no tests. `dunst check` runs gates, required proofs, then behavior tests. `dunst check:cold` repeats all work fresh. Disable task reuse in production.

**MUST.** Before dispatch reject missing work, changed commands, cycles, broken prerequisites, empty suites, and missing cache policies. Record every selected task's ID, phase, prerequisites, inputs, bounded invocation, and outcome. Include separate CI jobs. Limit concurrency, time, and output. Reap descendants after cancellation. Keep target code and tests in their language. Allow only direct pinned tools for target work. No interpreted Dunst logic, executable policy configs, or fallback runners.

- **Required locally:** Format (matches formatter), Types (strictest mode), Boundaries (runtime, layer, cycle and edge rules), Bans (all spellings), Reserved files (generated registry current). Run tests in both full checks.
- **SHOULD pass locally:** [Lint ceiling](#lint-ceiling-and-ledger), [Comments and Markdown](#subtraction), [File size and Width](#bounded-context), [Expiry](#exceptions-and-suppressions).
- **Optional:** [Dead code](#subtraction) locally; [Test value](#testing) and generated web UI property checks in CI only.

Portable gates cover file size, width, expiry, and Markdown.

### Lint ceiling and ledger

**SHOULD.** Enable all stable groups (including restrictions) and relevant plugins at error. Leave unstable groups (nursery, preview) off. In the linter config (**ledger**), give each disabled or narrowed rule a one-line reason:

- **Collision.** No spelling satisfies two rules or a rule and the formatter or compiler. Prove with minimal fixtures in `templates/fixtures/<lang>/collisions/`.
- **Standing choice.** The 5,000-token cap replaces line-count, function-length and statement-count lints. Keep complexity, nesting depth and parameter count on.
- **Explicit approval.** Repository-wide maintainer decision, e.g. `LICENSE` replaces per-file copyright notices.

### Bans

**MUST.** Give each nuanced API one owner in `client/` or `primitives/` per runtime. Cover network transport, filesystem writes, environment variables, subprocesses, timers, clocks, locks and effect hooks. Mechanically reject every spelling outside its owner.

**SHOULD.** Name the replacement function in each [ban diagnostic](#gate-diagnostics-and-self-tests).

### Exceptions and suppressions

**MUST.** Limit each exception to one file or folder. Record a concrete reason, maintainer approval and `until YYYY-MM-DD` in `size-limits.txt` or the ledger. Reject disguised suppressions (`const oneNote = 1`, an alias for banned `process.env`).

Review aliases, extra layers, obscure expressions and reordered work introduced solely to satisfy lint. A style fix isn't a suppression. Prefer a clear, compliant fix. If none fits, keep the rule on, report the code and diagnostic, and seek explicit approval for the narrowest [ledger change](#lint-ceiling-and-ledger).

**MUST.** Limit exceptions to 90 days. `dunst gates` rejects expired dates and dates over 90 days ahead. The Comments gate rejects inline suppressions.

### Gate diagnostics and self-tests

**MUST.** Each failing gate exits non-zero and names the rule and site. Test each with negative fixtures outside scanned paths. For a new, changed or problematic gate, pair the targeted failure with an idiomatic example that must pass.

**SHOULD.** Name the remedy: owner, edge file, folder rule, command or replacement function. Map fixed compiler codes (e.g. rustc `E0603`) to remedies in `CODING_STANDARDS.md`. The [paired pilot](EXPERIMENTS.md#what-the-pilot-compares) compares these diagnostics with terse rejections.

## Testing

**MUST.** Test observable behavior through entry or edge files, never internal helpers.

- **In-process:** test through the merged interface, then delete superseded shallow-module tests once covered.
- **Local stand-in** (e.g. embedded database): test directly, no public port.
- **Remote or third-party service:** add a port once two adapters exist (production in `client/`, in-memory or fake in tests).

**Test value (optional CI).** Mutate changed files. Fail if any new test kills no mutant missed by existing tests.

### Finite safety checks

Review dispatch, publication, and durable writes for proof obligations. Keep an inventory independent of discovery: model ID, domains, initial states, actions, refusals, transitions, invariants, bounds, fault assumptions, and required reachable cases. Cover scheduling, verified snapshot publication, decreasing budgets, and inventory.

Pin `verify` 0.1.0 at Blood v0.0.19. Disable verdict reuse. Exhaust each independent model with `explore`. Check real decisions on every reachable transition and refusal with `conform`. Check hidden state and emitted decisions with `refine_out`. Require separate `assert_proved()` results for safety and implementation. Accept only `.Proved`. Missing cases, stale or incomplete work, and surviving mutants fail the check.

Save the revision, bounds, reached cases, graph counts, verdicts, and shortest counterexample per planted fault. Finite proofs assume a sound model and checker. They do not establish liveness, arbitrary graph safety, or OS behavior. Test actual processes, interruption, and restart separately.

## Adoption mechanisms

Keep adoption tools outside runtime code and independent of agent orchestrators.

- **Exemplars.** Before migration, build one example per recurring layout role (feature, client, etc.).
- **Behavior pins.** Review scenario commands and files first. Use `dunst pin record` before refactoring and `dunst pin compare` afterward.
- **Monotonic baselines.** `dunst budget record` only lowers counts after initial measurement. `dunst budget check` rejects increases and unrecorded decreases. At zero, `dunst budget finish` removes the baseline and restores raw gates. Use `baseline` lines in `size-limits.txt` for size and width.

**Cold-agent probes.** Give a fresh agent a one- or two-sentence product request naming no files or rules. Require all five:

1. Mapped paths and reserved feature filename.
2. Exemplar followed, interface test included.
3. No manual shared-file edits.
4. Gates and new tests pass without suppressions or exceptions.
5. Gate failures fixed at the cause, no workarounds. Review whether lint alone prompted an unnecessary alias, layer, obscure expression or change in execution order.

### Bootstrap a standalone bundle

For CLI work in a skill, use a private writable copy of `framework/tools/dunst/`. Require the root `package.blood`, workspace, lock, and bootstrap registry. On Linux x86-64 use the native Blood 0.0.19 compiler `5e13f0cd` with store `c0ae8ad1`, Clang 23.1.5, LLD 23.1.7, glibc 2.44, and GCC runtime 16.2.1. Check the reviewed `distribution.tsv` independently of Git and `VERSION`.

Set `BLOOD_NO_VERDICT_CACHE=1`. Run `blood pkg fetch` or `blood pkg fetch --offline` with a complete provisioned store. Require `blood check`, `blood lint --frozen`, and `blood test --frozen` to pass before `blood build --release --frozen -o dunst`. Compare `./dunst --version` with the reviewed interface version. Never install into an application for design review.

## Shipped kit mapping

Keep the application language and tests. Each project owns a locked `tools/dunst/` workspace. Run `dunst registry` to generate entries and `dunst registry --check` to detect drift. Verify all four samples with `dunst test:kits`.

### Blood

Propose Blood only for eligible new projects with an open stack. Require design approval before writing. Keep the CLI and shop on the same layout: `src/app/` bounds input and supplies services, `src/features/<name>/command.blood` declares needs and typed failures, and live clients alone own host access. Generate `src/app/registry.blood` in sorted order. Keep features and service contracts grant-free. Check resolved references, namespace ownership, dependencies, exports, and grants. Require pinned formatting, full compiler checking, lint, tests, and an executable build.

In shop, checkout needs `inventory.Stock`. Only `inventory_file` writes stock. Test `Stock.reserve` through its edge for receipts, shortages, and unavailability. Race two buyers and interrupt atomic publication.

### TypeScript

For links-api, map `src/features/<name>/route.ts` to `src/registry.ts`. Import through `index.ts`. Run pinned Node, format, strict type, lint, and dependency checks. Test nested edges, environment access, and leaked handles.

### Python

For tallies, map `src/app/features/<name>/_command.py` to `src/app/registry.py`. Export through `__init__.py` and `__all__`. Keep Ruff, basedpyright, import-linter, dead-code checks, and private module enforcement.

### Rust

For notes, map `src/features/<name>/mod.rs` to `src/features/mod.rs`. Keep inner modules private. Run rustfmt, Clippy on all targets, boundary checks, cargo-machete, and offline cargo-deny.

## Porting and conformance checklist

1. Map source roots and edges or public exports in `CODING_STANDARDS.md`. Name `check` and `gates` in `AGENTS.md`.
2. Prefer static typed [discovery](#discovery-and-registries); otherwise generate with `--check`.
3. Pin the formatter and strictest type checker. Compare checkers on the same sample in strictest mode.
4. Build the [lint ceiling and ledger](#lint-ceiling-and-ledger), including inner plugin switches at error and minimal collision fixtures.
5. Enforce [boundaries](#layout-map-and-allowed-imports) with a resolved import graph or compiler visibility plus `ast-grep`. Prove an edge bypass fails three folders deep.
6. Cover every spelling in [bans](#bans). Name replacements by default.
7. Enforce the [comment policy](#subtraction). Inspect comment and docstring tree-sitter kinds with `ast-grep run --pattern '// x' --lang <language> --debug-query=cst .`.
8. Include the locked CLI workspace, `size-limits.txt`, and `markdown-paths.txt`. Run `dunst gates` from the root. Include every exception config.
9. Check [dead code](#subtraction) only with a documented zero-false-positive guarantee.
10.   Verify each gate rejects a negative fixture with the expected message.
11.   Prove workspace coverage through `dunst verify-workspace`, `dunst gates`, and `dunst check`.
12.   For legacy repositories, add [monotonic baselines](#adoption-mechanisms).
13.   Run one cold-agent probe per recurring layout role. Fix gate, message or exemplar faults exposed by the [five criteria](#adoption-mechanisms).
