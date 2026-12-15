# Working on Dunst

For application checks, [apply a kit](DISTRIBUTION.md#apply-a-kit).

## Check a change

At the repository root with Node, Bun, Git, Python, `uv`, Make and stable Rust ([CI versions](.github/workflows/check.yml)):

```sh
bun install --frozen-lockfile
bun run check
```

`bun run gates` skips tests. Both commands first run the same check as `bun run verify-workspace`: compare Git-visible manifests and the resolved Nx graph to [the workspace contract](tools/workspace.mjs). Register a new project there; account for fixtures and standalone workspaces separately. Run all seven gates before the scripts, pilot and lab suites. No cloud, daemon, affected filtering or test-result cache is required.

For one suite without prerequisites use `bun run test:scripts`, `bun run test:pilot` or `bun run test:lab`. Raw `nx run` is useful for inspection and focused runs; it bypasses the independent workspace check.

For installation, config conflicts, upgrades and rollback:

```sh
bun test ./scripts/install.test.ts ./scripts/kit.test.ts
```

## Update the skills

Edit root framework docs, `adoption/`, `scripts/`, `templates/` or instructions in `skills/dunst/` and `skills/dunstify/`. Never hand-edit generated `framework/` directories or the example's copy of `tools/verify-workspace.ts`. The build refreshes both.

```sh
bun run build:skills
bun test ./scripts/skills.test.ts
```

Tests reject missing, stale or modified files and check standalone use. Commit generated files with sources.

## Test a language kit

Install [kit CI tools](.github/workflows/kit-conformance.yml), including Node, `just`, `cargo-deny` and `cargo-machete`. Run conformance tests for `templates/` kits and samples:

- All: `bun run test:kits`.
- One: `bun run test:kits:ts`, `bun run test:kits:python` or `bun run test:kits:rust`.

Check the [standalone Effect application](adoption/alchemy.md#run-the-reference) separately. It has its own lockfile; the base kit doesn't install Alchemy.

## Test the evaluation tools

The [paired smoke test](EXPERIMENTS.md#smoke-test-examples) checks `pilot/` grading, not model quality. For live studies, use the [controlled study CLI](lab/README.md).

## If temporary storage fills up

If checks, kit tests or pilot runs exhaust `/tmp`, set `TMPDIR` to private storage with space:

```sh
(
    set -eu
    cache=${XDG_CACHE_HOME:-$HOME/.cache}
    mkdir -p "$cache"
    scratch=$(mktemp -d "$cache/dunst-XXXXXX")
    trap 'rm -rf "$scratch"' EXIT
    TMPDIR="$scratch" bun run test:kits
)
```
