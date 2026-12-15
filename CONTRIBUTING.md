# Working on Dunst

These commands check Dunst itself. To add checks to your own project, [apply a kit](DISTRIBUTION.md#apply-a-kit).

## Check a change

From the repository root, with Bun, Git, Python, `uv`, Make and stable Rust available (see [CI versions](.github/workflows/check.yml)):

```sh
bun install --frozen-lockfile
bun run check
```

`bun run gates` skips tests. For a focused run, use `bun run test:scripts`, `bun run test:pilot` or `bun run test:lab`. To test installation, config conflicts, upgrades and rollback together:

```sh
bun test ./scripts/install.test.ts ./scripts/kit.test.ts
```

## Update the skills

Edit the framework documents, `adoption/`, `scripts/` and `templates/` at the repository root. Edit skill instructions in `skills/dunst/` or `skills/dunstify/`. Never edit their generated `framework/` directories by hand.

```sh
bun run build:skills
bun test ./scripts/skills.test.ts
```

Commit the generated files with their sources. The tests reject missing, modified or stale files and check that each skill can stand alone.

## Test a language kit

`templates/` holds the kits, sample applications and conformance tests. For all three kits, install the [kit CI tools](.github/workflows/kit-conformance.yml), including Node, `just`, `cargo-deny` and `cargo-machete`, then run `bun run test:kits`. To test one stack, use `bun run test:kits:ts`, `bun run test:kits:python` or `bun run test:kits:rust`.

## Test the evaluation tools

Use the [paired smoke test](EXPERIMENTS.md#smoke-test-examples) for the local runner in `pilot/`. It checks grading, not model quality. For live studies, use the [controlled study CLI](lab/README.md).

## If temporary storage fills up

Checks, kit tests and pilot runs can exhaust a small `/tmp`. Point `TMPDIR` at a private directory on a volume with space. For example:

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
