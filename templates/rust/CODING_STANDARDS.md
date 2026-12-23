# Coding standards

`dunst check` runs gates then tests. `dunst gates` skips tests. `[workspace.lints]` in `Cargo.toml` lists disabled lints with reasons.

## Prepare the Rust kit

Use Dunst 1.0.0 built with Blood 0.0.19, compiler `5e13f0cd` and store `c0ae8ad1`. Run the following commands in the project root on Linux x86-64. Put the native tools on PATH. Provision the RustSec database before switching offline.

```text
rustup toolchain install 1.99.1 --profile minimal --component clippy,rustfmt
cargo install --locked ast-grep@0.51.3 cargo-deny@0.20.2 cargo-machete@0.9.2
cargo deny fetch
dunst prepare
dunst prepare --offline
dunst registry --check
dunst check:cold
```

Rust 1.99.1 includes Cargo 1.99.1, Clippy 0.1.99 and rustfmt 1.10.0. Keep the package name in `Cargo.lock` and `Cargo.toml` identical. The notes sample has no external crate dependencies. Cargo uses the checked-in lock. Refresh the advisory database with `cargo deny fetch` before it expires.

## Smoke test the notes sample

From the Dunst source root, run `dunst test:kits --language rust` to exercise the notes sample, gate fixtures, migration budget and competing lint rules. In a fresh notes installation, run:

```text
cargo run --quiet --frozen -- notes.txt add buy milk
cargo run --quiet --frozen -- notes.txt list
```

Expect no output from the first command and `1. buy milk` from the second. Run `dunst test` for both interface tests.

## Layout map

One runtime: `src/`, no `shared` crate. Cross folders only through edge files: `use crate::client::<fill-store-owner>::<fill-store-function>;`.

| Noun | Place | Job | Writes | Allowed imports |
| --- | --- | --- | --- | --- |
| Entry file | `src/main.rs` | Declare `client`, `features` and `primitives`; call features | none | edge files |
| Registry | `src/features/mod.rs` | One generated `pub(crate) mod` per feature folder | none | feature folders |
| Feature | `src/features/<name>/` | Product work: <fill-features> | none | own files, features, `crate::client`, `crate::primitives` |
| Reserved file | `src/features/<name>/mod.rs` | Feature edge file | as feature | as feature |
| Client `<fill-store-owner>` | `src/client/<fill-store-owner>/` | Sole writer | <fill-store-file> | own files, clients, `crate::primitives` |
| Primitives | `src/primitives/` | Stateless, independent of features and external systems | none | own files |
| Edge file | `mod.rs` at every depth in features, clients and primitives | Declarations and re-exports | as folder | as folder |
| Inner module | Nested file or folder in those layers | Private concept | as parent | own files, parent's imports |
| Tooling | `tools/dunst/`, `gates/fixtures/`, root configs | Dunst CLI and Rust fixtures | none | outside `src/` |

Declare children with `pub(crate) mod` in `src/features/mod.rs`, `src/client/mod.rs` and `src/primitives/mod.rs`. Below those, use plain `mod`, mark inner items `pub(crate)` and re-export public names with `pub(crate) use`.

## Placement order

First match for new or moved code:

1. Stateless and independent of features and external systems: `src/primitives/`.
2. Writes a durable value or knows an external system: its existing owner in `src/client/`.
3. Concept with its own interface: a module with its tests inside.

Keep the rest in its feature. Export the public interface from the edge file.

## Folder rule

Unless exempt, turn oversized files into folders named for their concepts. Re-export through `mod.rs` and apply placement order to the parts. Never add siblings like `store_utils.rs`. Group wide folders by concept the same way.

## Adding a feature

Add `src/features/<name>/mod.rs` with declarations and re-exports. Run `dunst registry`. Never edit `src/features/mod.rs` by hand.

## Bans

Name the replacement in each `clippy.toml` ban. Use `#[expect(clippy::disallowed_types, reason = "...")]` only on the owner statement that needs it. Keep public signatures, re-exports and other methods checked. List each owner file in `rust-owners.txt` by its path from the project root.

## Rules and their gates

| Rule | Gate | Fix |
| --- | --- | --- |
| Formatting | `cargo fmt --all --check` | `Diff in`: run `cargo fmt --all` |
| All ceiling lints; nesting ≤5 | `cargo clippy --workspace --all-targets -- -D warnings`, `[workspace.lints]` in `Cargo.toml`, `clippy.toml` | Follow `help:`. Ask the user about unsuitable lints |
| Types | Same Clippy run | `error[E…]`: use `rustc --explain <code>` and fix the type |
| Enter through `mod.rs` | rustc visibility | `E0603`: import the re-export or add `pub(crate) use` in `mod.rs` |
| Only mapped paths and imports in `src/` | `dunst gates` parses Rust syntax with ast-grep | Import the allowed edge |
| Banned APIs only in owners | Same Clippy run | |
| No source comments | `dunst gates` | Remove the comment or doc attribute |
| ≤5,000 tokens/file (`ceil(bytes / 4)`) | `dunst file-size size-limits.txt` | |
| ≤20 entries/folder | `dunst width size-limits.txt src` | |
| Registry matches feature folders | `dunst registry --check` | Run `dunst registry` |
| No expired exceptions | `dunst expiry size-limits.txt Cargo.toml clippy.toml` | |
| Markdown only in `markdown-paths.txt` paths | `dunst markdown markdown-paths.txt` | |
| No unused dependencies | `cargo machete` | Delete from manifest |
| Allowed licenses, known sources, no advisories | `cargo deny --frozen check`, `deny.toml` | Upgrade or ask the user about licenses or advisories |
| Passing tests | `cargo test --workspace --frozen` | Fix code; change tests only for intended behavior changes |
| Each fixture fails with the expected message | `dunst test:kits --language rust` in the Dunst source root | |

## Rules that need judgment

- Parse incoming data into a type. Trust it inside.
- Give each new external system or durable value a client. Name its function in the `clippy.toml` ban.
- Test observable behavior through module edge files.
- Give exceptions a reason and an `until` date at most 90 days out. Record size exceptions in `size-limits.txt`. Never put an exception on a client signature.
- During migration, run `dunst budget check` to compare violations by path and rule. After fixing violations, run `dunst budget record` to lower the baseline. At zero, run `dunst budget finish` to restore the raw gates.
