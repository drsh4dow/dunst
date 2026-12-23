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

1. Set the version in `tools/dunst/src/client/operations/edge.blood`, `tools/dunst/src/app/package.blood`, `tools/dunst/release/package.json`, the kits and the README.
2. Push the tag `v<version>`. The `release` workflow builds the binary and uploads the package and its SHA-256.

The download links in the kits work only after the release exists. To try a package before that, run `tools/dunst/dunst-bench pack ./dist` from the repository root.
