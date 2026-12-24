# Working on Dunst

## Build

You need Linux x86-64, [Blood 0.0.19](https://github.com/anomalyco/blood/releases/tag/v0.0.19), Clang 23 and LLD 23. In `tools/dunst/`:

```text
blood pkg fetch
blood check
blood lint --frozen
blood test --frozen
blood build --release --frozen -o dunst
blood build bench.main --release --frozen -o dunst-bench
```

Set `BLOOD_NO_VERDICT_CACHE=1` so that the proofs run again. Put `tools/dunst/` on `PATH`.

`dunst` ships to users. `dunst-bench` packages and tests it. Only this repository needs `dunst-bench`.

## Try a kit

With the local build on `PATH`, start in a new Git repository outside this checkout:

```sh
git init shop && cd shop
dunst init --language python
dunst prepare
dunst lint
```

Choose `typescript`, `python`, `rust` or `blood`. The kit's `AGENTS.md` lists its native checks. Run `dunst lint --fix` after adding or removing a feature. Use `dunst lint --rule file-size` to focus the report or `dunst lint --all` to list every site. The exit status covers all rules.

The [rules](skills/dunst/rules.md) explain the layout. Copy [dunst](skills/dunst/) and [dunstify](skills/dunstify/) into your agent's skills directory for design reviews and project adoption. See the [study results](lab/RESULTS.md) and [experiments](EXPERIMENTS.md) for evidence and limitations.

## Check a change

Run `dunst lint` at the root, in `tools/dunst/` and in `templates/blood/`. Then run the suites your change can affect, from the root:

| Command | Checks |
| --- | --- |
| `dunst-bench kits [language]` | Packs the release, sets up each kit from it, runs the native check and sample, then plants each mistake in `tools/dunst/cases/` |
| `dunst-bench migration` | `pin`, `survey`, `measure` and `budget` |
| `dunst-bench test:pilot` | The pilot's grading, with known good and bad solutions |
| `dunst-bench test:lab` | The study sandbox, grading and receipts |

`kits` needs the tools of each language: Node 26.15.1, pnpm 12.30.1, uv 0.13.12, and rustup with ast-grep 0.51.3, cargo-deny 0.20.2 and cargo-machete 0.9.2. For `migration`, set up the [analysis tools](skills/dunstify/survey.md#measure-once-on-a-new-run). For `test:lab`, read [the lab guide](lab/README.md#check-isolation-and-grading).

When you add or change a rule, add a case to `tools/dunst/cases/<language>.json`: the mistake, the edit and the expected message. Run the [Alchemy example](skills/dunstify/stacks/alchemy.md#run-the-reference) if you change TypeScript boundaries.

Documentation for agents lives in `skills/`. Do not repeat what a lint message or a kit already says.

## Release

1. Set the version in `tools/dunst/src/client/operations/edge.blood` and `tools/dunst/src/app/package.blood`. Kits and their CI use the latest GitHub Release.
2. Run `tools/dunst/dunst-bench pack ./dist` from the repository root. Check the Linux archive with `(cd dist && sha256sum -c *.sha256)`. Extract it in an empty directory and keep `bin/` beside `templates/`.
3. Run the [release workflow](.github/workflows/release.yml) manually to rehearse without publishing. Blood emits LLVM IR on Linux. The macOS arm64, macOS x64 and Windows x64 runners link their own objects. All four runners extract their archive, check the version, initialize a TypeScript project, compare a copied template and lint a Git repository.
4. Push a matching `vX.Y.Z` tag to publish verified archives, `SHA256SUMS.txt` and build attestations. Publication requires all four archives and passing native checks on every platform.

Only Linux x64 has passed the full kit suites locally. Use Linux or WSL2 for migration analysis and Linux-specific tool paths. Windows and macOS builds remain experimental until their native checks pass. The first public release must exist before kit CI can install Dunst.
