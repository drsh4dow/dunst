# <fill-repo-name>

```text
cargo install --locked ast-grep@0.51.3 cargo-deny@0.20.2 cargo-machete@0.9.2
dunst prepare        fetch the locked crates
cargo test           run the tests
cargo xtask check    everything CI runs; must pass before a commit
dunst lint --fix     regenerate src/features/mod.rs after adding or removing a feature
```

## Where code goes

Take the first match:

1. `src/primitives/`: stateless, and knows no feature, client or outside system.
2. `src/client/<name>/`: writes a durable value or talks to an outside system. One client owns each.
3. `src/features/<name>/`: everything else.

A folder's public interface is its `mod.rs`: plain `mod` for children, `pub(crate) use` for what callers need. Copy the nearest existing feature.

## Rules that need judgment

- Parse incoming data at the edge and trust the type inside.
- Give a new outside system its own client. Ban its raw API in `clippy.toml` and name the replacement there. List the owner file in `rust-owners.txt` and put `#[expect(clippy::disallowed_methods, reason = "...")]` on the one statement that needs it.
- Test through a feature's or client's `mod.rs`. List the test in `required-tests.txt`.
- When a file grows too large, make it a folder named for its concept. Do not add `_utils` siblings.
- A `size-limits.txt` exception needs a reason, a maintainer's approval and an `until` date within 90 days.
- Do not contort code to satisfy a lint rule. Report the rule and the code instead.
