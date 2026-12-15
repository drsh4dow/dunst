# Rust

## Kit

The [Rust template](../templates/rust/) and [notes CLI](../templates/fixtures/rust/sample/) use the [single-runtime layout](../SPECIFICATION.md#shipped-kit-mapping). Examples use the [pinned compiler](../templates/rust/rust-toolchain.toml), just 1.59.0 and the tools in the [justfile](../templates/rust/justfile).

1. **Follow the [installation steps](gates.md#the-gates)** for `rust`. For a migration, format separately with `cargo +1.99.1 fmt --all` before installing.
2. **Merge existing manifests by hand.** Add the kit's members and both lint tables to the [workspace manifest](../templates/rust/Cargo.toml). Set `workspace = true` under `[lints]` in each member. Include `xtask` in Dockerfiles and other build steps that list members.
3. **Fill in the crate, features and file owner** using the [sample fills](../templates/fixtures/rust/sample-fills.json). Match the owner path in `boundaries.yml` to the functions in `clippy.toml`. Check even the messages without placeholders: settings, clocks, scheduling and subprocesses must name real client functions.
4. **Review the ledger with maintainers.** The kit's `xtask` assumes approval to disable `question_mark_used`, `single_call_fn` and `unused_crate_dependencies`. Adapt the code if keeping any enabled.
5. **Run `just tools`** from the workspace root. It installs pinned tools with `cargo install --locked` and fetches the advisory database. On a clean new project, [finish](#baseline) removes the migration binary and its `serde_json` dependency.

## Source root and edge file

**Separate runtimes** into binary-only crates in one Cargo workspace. Each depends on the `shared` library. A binary alone exposes no library to import from another runtime (`E0432`). In `shared/src/lib.rs`, declare contracts with `pub mod` rather than `pub use` under Clippy's `pub_use` rule.

**Expose only the edge** within a crate, as in the [notes example](../templates/fixtures/rust/sample/src/features/notes/mod.rs):

- Declare each layer's children with `pub(crate) mod`.
- In a feature or client `mod.rs`, use `mod summary;` and `pub(crate) use summary::summarize;`. Mark the inner item `pub(crate)`. Keep implementations out of `mod.rs` for `definition_in_module_root`.
- Verify that outside access through `reports::summary::summarize` fails with `E0603`.

**Regenerate declarations** with `cargo run --quiet --package xtask --bin registry`. Append `-- --check` to detect drift. Without a `mod` declaration, both `cargo clippy` and `cargo fmt --check` can skip an entire feature.

The [generator](../templates/rust/xtask/src/bin/registry.rs) enumerates directories, so keep unrelated folders out of `features/`. It formats declarations with `rustfmt --edition <edition> --emit stdout`. Update the edition with the manifest.

## Ceiling

Compare `rustc -W help` and `clippy-driver -W help` against the [workspace ledger](../templates/rust/Cargo.toml). To find candidate additions to `[workspace.lints.rust]` on a toolchain update:

```sh
rustc -W help | awk '$2 == "allow" && $1 !~ /^(missing-docs|unused-crate-dependencies)$/ { gsub("-", "_", $1); print $1 " = \"warn\"" }'
```

- **New rules:** diff the output rather than appending it. Check for unstable lints via `unknown lint` diagnostics from pinned stable Clippy.
- **Priority:** set groups to `-1` so individual rules at the default `0` win. `lint_groups_priority` rejects ties. The kit uses `warn` plus `-D warnings` in the gate so builds and tests can run while counting old warnings.
- **Limits:** distinguish `too_many_lines` from `too_many_arguments` and `cognitive_complexity`. Set `excessive-nesting-threshold` or `excessive_nesting` may stay silent.
- **Scope:** check both the [root config](../templates/rust/clippy.toml) and [xtask config](../templates/rust/xtask/clippy.toml). Clippy uses the nearest one, so `xtask` doesn't inherit app API bans.

For tests, `tests_outside_test_module` can flag even `tests/*.rs`, while `inline_modules` rejects `mod tests { ... }`. Declare `#[cfg(test)] mod tests;` with a separate `tests.rs`. For integration tests, declare `#[cfg(test)] mod cases;` in `tests/<name>/main.rs`, as in the [gate harness](../templates/rust/xtask/tests/gates/).

## Known collisions

Run the [proof test](../templates/rust-collisions.test.ts) on the [spelling fixtures](../templates/fixtures/rust/collisions/). It re-enables the disabled lint and checks diagnostics and ledger reasons. Don't claim collisions in these cases:

- `separated_literal_suffix` and `unseparated_literal_suffix` both accept `let n: u32 = 1` or `show::<u32>(1)`. For `default_numeric_fallback`, give a meaningful binding an explicit type, such as `const FOUND_EXIT: i32 = 1;`. `cargo clippy --fix` can leave `1u32` alone because the suffix fixes undo one another. Run `cargo fmt` afterward and review the rest manually.
- `dead_code_pub_in_binary` can accept a function called by the library's own `#[cfg(test)]` tests. `unused_crate_dependencies` can be satisfied in an integration test by `use <dep> as _;`. The latter's overlap with `cargo machete` is a reason for review, not a collision.
- `mod_module_files` and `self_named_module_files` can both accept `#[path = "edge/edge.rs"] mod edge;`. The kit's preference for `mod.rs` is a layout choice.
- Clippy silences `question_mark` while `question_mark_used` is on. `single_call_fn` can flag helpers deliberately hidden behind an interface. These are approval questions.
- With the comment gate, `missing_errors_doc`, `missing_panics_doc`, `missing_safety_doc` and `undocumented_unsafe_blocks` can prohibit specific public signatures or unsafe blocks. A restriction on a construct is not the same as a requirement to document every crate. See [collision review](gates.md#the-ceiling).

## Boundaries

Run [ast-grep boundary rules](../templates/rust/boundaries.yml) from the workspace root: `files` and `ignores` match relative paths. Scan the member directories explicitly so fixture crates stay outside the scan. In a larger workspace, include `shared` in the primitives restriction and use member-relative owner paths such as `server/src/client/scheduler/wait.rs`.

A rule matching every `use_declaration` and `scoped_identifier` reports `use crate::client::ledger;` three times. Match the declaration or the outermost scoped identifier outside a declaration. Exercise both `use` imports and fully qualified calls when extending the checks.

## Bans

Set a `reason` for each entry in Clippy's `disallowed-methods`, `disallowed-types` and `disallowed-macros`. Clippy prints it in diagnostics and may flag a type at both import and use.

Clippy can't scope those lists by path. To allow the [notes file owner](../templates/fixtures/rust/sample/src/client/notes_file/store.rs) to use a type:

1. Isolate access in one file with `#![expect(clippy::disallowed_types, reason = "...")]`. Allow its path under `lint-levels-live-in-cargo-toml` in `boundaries.yml`.
2. Check for unrelated API use: the attribute covers **every** entry of that lint. `unfulfilled_lint_expectations` catches stale expectations.
3. For a temporary [exception](../SPECIFICATION.md#exceptions-and-suppressions), use a YAML block list for `ignores`. Put the reason, approval and `until YYYY-MM-DD` beside the exact path where `expiry.sh` reads them.

Run Clippy with `--manifest-path` on the [ban fixture](../templates/rust/gates/fixtures/bans/Cargo.toml) to resolve the workspace config. It denies all three lints. Share a [fixture workspace](../templates/rust/gates/fixtures/) and commit its lockfile. Separate empty `[workspace]` tables can create a lockfile per fixture on first run.

## Comment check

Rust's AST uses `line_comment` and `block_comment`, not `comment`. These also cover `///`, `//!`, `/** */` and `/*! */`. For `#[doc = "..."]`, `#![doc = "..."]` and `#[cfg_attr(all(), doc = "...")]`, the [kit rule](../templates/rust/no-comments.yml) checks attributes for `\bdoc\s*=`. Use the [inventory command](gates.md#the-comment-check) with this rule and scan app and `xtask` sources.

## Baseline

Fix compile and deny-level errors first. The [budget binary](../templates/rust/xtask/src/bin/budget.rs) counts only warnings from `cargo clippy --workspace --all-targets --message-format=json`.

1. Record with `cargo run --quiet --package xtask --bin budget -- record`. Commit `budget.txt`, size and width entries in `size-limits.txt` and the `justfile` change together.
2. Check with `cargo run --quiet --package xtask --bin budget` (no verb). Keep both scans and the Clippy command synchronized with `RAW_STEPS` and member paths in the binary.
3. At zero, review the [cleanup precautions](gates.md#the-baseline), then run `cargo run --quiet --package xtask --bin budget -- finish`. Check the restored commands and removal of `serde_json` from `xtask/Cargo.toml`.

If counts look high, one warning can appear per target. Deduplicate by `message.code.code` and the primary span's filename, line and column before totaling by file and rule. Ast-grep supplies `file` and `ruleId` through `--json=stream`.

## Dead code

Inspect `dead_code` rows in the Clippy JSON. The [rustc documentation](https://doc.rust-lang.org/rustc/lints/listing/warn-by-default.html#dead-code) limits the lint to unused, unexported items and warns that removing unread fields can change behavior. Check for a destructor with side effects or a field that prevents an auto trait such as `Send` before deleting it.

## Mutation tool

For [Test value](gates.md#the-check-command), run `cargo install --locked cargo-mutants --version 27.1.0`.

- Select files with `cargo mutants -f 'src/features/billing/**/*.rs'`. A bare folder can select nothing. `cargo mutants --in-diff <diff-file>` selects changed lines, not whole changed files.
- Check `mutants.out/missed.txt` for survivors (exit 2). Ignore `mutants.out/` in Git.

## Check command

Use `just gates` or `just check`. Cargo's built-in `check` wins over an alias. The [justfile](../templates/rust/justfile) runs `cargo deny --offline check`. Refresh the database with `cargo deny fetch`.

For a migration, run `cargo deny check advisories` before upgrading dependencies. Review each advisory and its fix separately. If maintainers accept one, record its ID and reason under `[advisories]` in [deny.toml](../templates/rust/deny.toml). `[licenses.private]` exempts unpublished workspace crates from third-party license checks.
