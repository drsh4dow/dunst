# Rust

The kit pins the compiler in `rust-toolchain.toml` and uses ast-grep 0.51.3, cargo-deny 0.20.2 and cargo-machete 0.9.2. `dunst init --language rust` copies it, and its `AGENTS.md` lists the commands.

## Adopt

1. For a migration, run `cargo fmt --all` in a separate commit first.
2. Merge the manifests by hand. Copy both lint tables to the workspace manifest and set `workspace = true` under `[lints]` in each member.
3. Match each path in `rust-owners.txt` with the function that `clippy.toml` names.
4. Provision the advisory database before you work offline.

## Edges

Declare the children of a layer with `pub(crate) mod`. In a feature's or client's `mod.rs`, write `mod summary;` and `pub(crate) use summary::summarize;`. Keep implementations out of `mod.rs`. Outside access to `reports::summary::summarize` must fail with `E0603`.

For several runtimes, use binary-only crates that depend on a `shared` library crate.

Clippy and rustfmt never see a module that nobody declares. Keep unrelated folders out of `features/`.

## Lint

- Compare `clippy-driver -W help` with the workspace table on each toolchain update.
- Groups sit at priority `-1` so that a single rule can override them. Use `warn` with `-D warnings` in the check so that builds still run.
- Clippy reads the nearest `clippy.toml`. Verify that each member uses the approved bans.
- Use `#[cfg(test)] mod tests;` with a `tests.rs` file. `inline_modules` rejects an inline module.
- These are not collisions: the two literal-suffix rules accept `let n: u32 = 1`, and `unused_crate_dependencies` accepts `use <dep> as _;` where a test links the crate for its side effects.

## Bans

Give each `disallowed-*` entry a `reason` that names the function to call. Clippy cannot scope a list by path. In the owner, put `#[expect(clippy::disallowed_types, reason = "...")]` on the one statement that opens the resource. The attribute covers every entry of that lint, so check for unrelated APIs in the statement. Test one authorized call and one leaked handle.

## Baseline

Fix compile errors first. Warnings repeat for each target.

## Dead code

Before you remove an unread field, check for a destructor or a blocked auto trait such as `Send`.

## Test value

Use cargo-mutants 27.1.0 with `-f 'src/features/<name>/**/*.rs'`. A bare folder can select nothing. Survivors are in `mutants.out/missed.txt`, with exit 2.
