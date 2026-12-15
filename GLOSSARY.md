# Glossary

Use one name per concept across Dunst documents, kits and gate messages. See the [specification](SPECIFICATION.md) for rules and the [kit mapping](SPECIFICATION.md#shipped-kit-mapping) for language-specific examples.

## Framework layers

- **Principle.** The engineering rationale behind a family of rules.
- **Portable invariant.** A guarantee every conforming implementation enforces, regardless of language.
- **Current testable policy.** A default limit, ban list or strict rule open to revision by architecture decision or paired trial.
- **Implementation.** The tools, configurations and scripts that enforce the rules in a particular stack.
- **Adoption.** Practices for starting or migrating a repository without a runtime dependency on an agent orchestrator.

## Architectural nouns

- **Layout map.** The table of paths, writers and allowed imports in `CODING_STANDARDS.md`.
- **Runtime directory.** A top-level source directory named for its execution target, such as `electron-main/` or `electron-renderer/`. Use `src/` for a single runtime. No imports between runtimes, even for types.
- **Contract.** `shared/` holds only types and schemas shared across runtimes. Its imports stay within `shared/`. Omit it in single-runtime repositories.
- **Entry file.** A runtime's startup file. It wires the registry and clients.
- **Feature.** One owned unit of product work in `features/<name>/`.
- **Reserved file.** The file that makes a feature discoverable by name, such as `route.ts`, `_command.py` or `mod.rs`.
- **Registry.** A generated list of features found through reserved files. Never edit it by hand.
- **Client.** The sole writer of a durable value or an adapter to an external system. It exposes named functions from `client/<name>/`.
- **Durable value.** State that outlives the process, such as a file, database row, stored setting or record in an external service.
- **Primitives.** Stateless code in `primitives/` that knows no feature or external system and imports only its own files.
- **Edge file.** The only file outside callers may import from a folder, even for types and at any depth. Examples: `index.ts`, `__init__.py`, `mod.rs`.
- **Inner module.** A private file or nested concept inside a feature, client or `primitives/`. Nested concepts have their own edge files.

See [allowed imports](SPECIFICATION.md#layout-map-and-allowed-imports) for the full dependency rules.

## Module design and structural signals

- **Module.** A folder with an edge file that hides the implementation behind an interface.
- **Interface.** Everything callers must know: exported symbols, types, invariants, error contracts and ordering guarantees.
- **Implementation.** The internal code behind a module's interface.
- **Depth.** How much behavior and complexity a small interface hides.
- **Shallow module.** A module whose interface is nearly as complex as its implementation, such as a pass-through wrapper.
- **Adapter.** An implementation you can swap without changing callers, such as a production client or an in-memory test double.
- **Locality.** Keeping code, tests and domain rules that change together in one owned folder.
- **Exemplar.** A working example chosen for contributors to copy, such as a feature and its interface test.
- **Placement order.** First match wins: `primitives/`, then `client/`, then a dedicated inner module. Other product logic stays in its feature.
- **Folder rule.** Split oversized files and wide folders by concept, using folders with edge files rather than suffixed siblings such as `store-utils.ts`.
- **Deletion test.** Imagine inlining the module. Merge it if the complexity vanishes. Keep it if the complexity resurfaces across callers.

Use [structural signals](SPECIFICATION.md#deep-modules-locality-and-the-deletion-test) to decide what to inspect:

- **Single importer.** Only one non-edge file imports a file. Consider moving it behind the importer's interface.
- **Name-stem sibling.** A file named `x-y` beside `x`. Consider folding it into `x` or a concept folder `x/`.
- **Hub.** A file imported by more than one-third of its folder's production files. Keep it accessible to the whole folder.
- **Concept count.** A file and its test, fixture and scenario siblings count as one concept when splitting a folder. The Width gate still counts raw entries.
- **Copy scan.** A search across modules for matching top-level definitions or repeated token blocks that might need one owner.

## Gates, rules, and exceptions

- **Gate.** An executable check that exits non-zero on failure and names the violated rule and site.
- **Gates command.** One command that runs all local mechanical gates without the test suite.
- **Check command.** One command that runs local gates cheapest first, then the test suite. Run it before every commit.
- **Lint ceiling.** Every stable lint group and relevant plugin enabled at error, with unfinished groups such as nursery or preview off.
- **Ledger.** The linter config, with a one-line reason beside every disabled or narrowed rule.
- **Collision.** No valid spelling satisfies two lint rules, or a rule and the formatter or compiler, at once.
- **Standing choice.** A lint rule kept off permanently because another gate owns the constraint, such as the file-size cap replacing line-count rules.
- **Nuanced API.** An operation callers can easily misuse, such as writing a file without coordinating concurrent readers.
- **Ban.** A mechanical prohibition on every spelling of a nuanced API outside its owner.
- **Ban owner.** The one file or folder in `client/` or `primitives/` allowed to call a banned API and expose a safe named wrapper.
- **Suppression.** Bypassing a gate without fixing the cause or holding a valid exception, for example with an inline disable directive or `Bun.env` for a banned `process.env`.
- **Exception.** An override for one file or folder with a reason, architecture approval and expiry date.
- **Expiry date.** An exception's `until YYYY-MM-DD` deadline, at most 90 days ahead by default. `expiry.sh` enforces it.
- **Baseline.** A committed count of remaining violations per file and rule during migration. Counts may only decrease. Delete at zero.
- **Budget script.** A stack-local tool implementing `record`, `check` and `finish` when native baselines are unavailable.
- **Behavior pin.** A snapshot of observable CLI, HTTP or file outputs that `scripts/pin.ts` compares byte for byte across refactors.

## Evaluation and experimentation

- **Probe.** A run with a fresh agent to test repository guidance. The short product request names no files, rules or exemplars.
- **Policy arm.** One experimental condition in a paired trial, such as `actionable` or `generic` gate messages.
- **Paired trial.** Two or more arms varying a single policy variable with identical starting code, prompt, model and budget.
- **Held-out task.** A task withheld during tuning and used only to validate a candidate policy before promotion.
- **Negative task.** A task where success means refusing an invalid change, rejecting a forbidden boundary crossing or avoiding an unapproved exception.
- **Isolated repo trial.** Each task starts from a clean checkout of the same baseline commit to prevent history drift.
- **Evolving repo trial.** Successive tasks land on one branch per arm to measure compounding pattern copying, drift and maintenance cost.
- **Clean-room grading.** Copying only permitted editable files from the agent workspace into pristine reference checkouts for gate and behavior checks.
- **Tamper finding.** An integrity violation recorded during clean-room grading: `modified`, `deleted`, `added_in_protected_dir`, `unauthorized_file` or `unreadable`.
- **Smoke test.** A deterministic fixture run checking the runner, tamper detection and grading. It cannot justify promoting a policy.
- **Independently correct unattended task.** A task completed within a fixed budget without human intervention that passes all external behavior, regression, gate and integrity checks. The count of these tasks is Dunst's primary empirical metric.
