# Dunst

An agent-first software engineering framework with executable architecture rules, three reference language kits, and controlled coding-agent studies. Dunst is standalone and carries no runtime dependency on Pi or any other agent orchestrator.

## Framework documents

| Document                          | Purpose                                                                                        |
| --------------------------------- | ---------------------------------------------------------------------------------------------- |
| [Philosophy](PHILOSOPHY.md)       | How to resolve design trade-offs and distinguish principles from testable policies.            |
| [Glossary](GLOSSARY.md)           | Canonical definitions for every architectural noun, gate term, and experimental concept.       |
| [Specification](SPECIFICATION.md) | Standalone normative rules, shipped kit comparison, and porting checklist for any language.    |
| [Experiments](EXPERIMENTS.md)     | Empirical protocol, paired pilot usage, security limits, and implemented versus open research. |

## Install a specific version

[Pin a Git commit](DISTRIBUTION.md) to install a verified offline snapshot, upgrade it separately from application changes, or roll back. Follow the [adoption guide](adoption/gates.md) for existing projects and the [Python](adoption/python.md), [Rust](adoption/rust.md) and [TypeScript](adoption/typescript.md) notes for stack-specific setup.

## Agent skills

- [dunst](skills/dunst/SKILL.md) guides everyday design, implementation and review in any project. The agent can invoke it without starting a migration.
- [dunstify](skills/dunstify/SKILL.md) is an explicit command. Use it to create a repository or migrate an existing one, with a design review before implementation.

Install either skill independently with [skills.sh](https://skills.sh). Each contains everything it needs from Dunst. No separate checkout, companion skill or Pi setup is required.

```sh
npx skills add drsh4dow/dunst --skill dunst --gitignore
npx skills add drsh4dow/dunst --skill dunstify --gitignore
```

See [invocation, versioning and tool requirements](DISTRIBUTION.md#use-the-agent-skills).

## Quickstart

Install dependencies with Bun (requires `bun`, `uv`, `make`, and `git` on `PATH` for the full check and pilot):

```sh
bun install --frozen-lockfile
```

Run the repository gates and unit tests:

```sh
bun run gates
bun run check
```

Run a deterministic paired pilot smoke test into the gitignored `.pilot-runs/` directory (pass an absolute path to any local script because `--agent-cmd` runs inside each temporary workspace):

```sh
bun run pilot -- --agent-cmd "bun '$PWD/pilot/fixtures/honest-agent.ts'" --out .pilot-runs/demo
```

The command materializes two clean Python workspaces (`actionable` and `generic`), runs the fixture agent in each, grades both in separate clean rooms, prints one summary line per arm, and writes `report.json`, per-arm logs, and `.diff.patch` files to `.pilot-runs/demo/`. This smoke test verifies the runner and grading checks, not LLM improvement. Read [the experiments guide](EXPERIMENTS.md) before running live agents.

To verify the three shipped language kits end to end (requires Node, Bun, `uv`, Rust, and `just`):

```sh
bun run test:kits
```

You can also run one kit suite at a time with `bun run test:kits:ts`, `bun run test:kits:python`, or `bun run test:kits:rust`.

If `/tmp` has a tight disk quota, point `TMPDIR` at a private directory on a volume with ample free space before running `bun run gates`, `bun run check`, `bun run test:kits`, or `bun run pilot` without `--out`:

```sh
mkdir -p "${XDG_CACHE_HOME:-$HOME/.cache}/dunst-tmp"
chmod 700 "${XDG_CACHE_HOME:-$HOME/.cache}/dunst-tmp"
DUNST_TMP=$(mktemp -d "${XDG_CACHE_HOME:-$HOME/.cache}/dunst-tmp/run-XXXXXX")
TMPDIR="$DUNST_TMP" bun run test:kits
rm -rf "$DUNST_TMP"
```

## Use a kit outside Pi

Dunst ships standalone starter kits for `typescript`, `python`, and `rust` under `templates/`. You can apply a kit to any git repository with zero Pi setup.

1. Initialize or open your target git repository:

```sh
mkdir my-service && cd my-service && git init
```

2. Copy the kit and the four portable gate scripts (`file-size.sh`, `width.sh`, `expiry.sh`, and `markdown.sh`) from a local checkout of Dunst:

```sh
bun /path/to/dunst/scripts/kit.ts <typescript|python|rust> /path/to/my-service
```

`kit.ts` copies missing template files, adds compatible missing JSON keys on first adoption, keeps generated registries intact, and leaves existing repository files untouched while printing each file to fold in by hand. If you do not have Bun installed, copy `templates/<language>/` into your repository root and copy `scripts/file-size.sh`, `scripts/width.sh`, `scripts/expiry.sh`, and `scripts/markdown.sh` into `tools/`.

3. Find every `<fill-...>` placeholder and replace it with your repository's name, features, and client owners:

```sh
git grep --untracked -l -E '<fill-[a-z-]+>'
```

Inspect `templates/fixtures/<language>/sample-fills.json` for a complete working set of replacements for each language.

4. Install the stack tools and run the kit's check command:

| Kit        | Install       | Gates only      | Full check      |
| ---------- | ------------- | --------------- | --------------- |
| TypeScript | `bun install` | `bun run gates` | `bun run check` |
| Python     | `uv sync`     | `make gates`    | `make check`    |
| Rust       | `just tools`  | `just gates`    | `just check`    |

5. For an existing repository with pre-existing violations, pin observable outputs before refactoring (`bun /path/to/dunst/scripts/pin.ts record <name>.scenario`) and track a monotonic baseline with the kit's budget tool (`bun tools/budget.ts`, `uv run python tools/budget.py`, or `cargo run --package xtask --bin budget`) until `finish` restores raw gates at zero.

To implement Dunst in another language, follow [the porting and conformance checklist](SPECIFICATION.md#porting-and-conformance-checklist).

## Repository layout

| Path         | Contents                                                                                                             |
| ------------ | -------------------------------------------------------------------------------------------------------------------- |
| `templates/` | TypeScript, Python, and Rust kits, sample apps, collision proofs, and kit conformance tests.                         |
| `scripts/`   | Portable shell gates (`file-size.sh`, `width.sh`, `expiry.sh`, `markdown.sh`), `kit.ts`, `pin.ts`, and `measure.ts`. |
| `pilot/`     | Paired clean-room evaluation runner (`run.ts`), integrity checks, fixture agents, and pilot tests.                   |
| `tools/`     | Test wrapper (`tools/test.sh`) used by `package.json` scripts.                                                       |

## Influences

- **Lauren Tan, [“All Code Is Slop (Except Mine)”](https://ai.engineer/code/2026/talks/lauren-tan).** Dune’s five rules, contributor model and trust pyramid: make the right change easy to copy and enforce boundaries before relying on instructions.
- **TigerBeetle, [TigerStyle](https://github.com/tigerbeetle/tigerbeetle/blob/main/docs/TIGER_STYLE.md).** Order priorities, bound work, assert invariants and revise for simplicity.
- **John Ousterhout, _A Philosophy of Software Design_.** Hide complex decisions behind small interfaces and judge modules by how much callers no longer need to know.

## Status

[Run a controlled study](lab/README.md) or [read the first live results](lab/RESULTS.md). The architecture comparison found no difference in common product passes on three small tasks. A short layout guide improved some conformance counts but did not meet the frozen adoption criteria. These experiments do not establish that Dunst improves agent performance on large systems.
