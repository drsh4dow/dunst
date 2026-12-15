# Python

## Kit

The [Python template](../templates/python/) and [tallies CLI](../templates/fixtures/python/sample/) use the [single-runtime layout](../SPECIFICATION.md#shipped-kit-mapping). Examples use Python 3.14, uv 0.13.9 and the [pinned dev group](../templates/python/pyproject.toml).

1. **Follow the [installation steps](gates.md#the-gates)** for `python`. For a migration, format separately with `uvx ruff@0.17.6 format .` before installing. Merge any existing `pyproject.toml` and `Makefile` by hand.
2. **Fill the metadata and bans.** The [sample fills](../templates/fixtures/python/sample-fills.json) distinguish distribution name, minimum Python version, owner paths and callable names. The import package is `app` regardless of distribution name. To rename it, update `src/app/`, `module-name`, `.importlinter`, `tools/registry.py`, `tests/test_gates.py`, `gate_fixtures/` and the layout map together.
3. **Keep empty `__init__.py` files** in the package, layer folders, `tests/` and `tools/`. Ruff's `INP001` checks for implicit namespaces.
4. **Run `uv sync`.** For a migration, apply safe fixes with `uv run ruff check --fix <path>` and review remaining findings. In a new repository without a baseline, omit `tools/budget.py`.

## Source root and edge file

**Public names:** re-export through `__all__` in `__init__.py`, as in the [tally edge](../templates/fixtures/python/sample/src/app/features/tally/__init__.py). Give private modules and subpackages distinct names. If `total` is also a module, `from app.server.features.billing import total` can register an import of `billing.total`. Use `_total.py` instead.

**Discovery:** set the filename, export and registry name in the [generator](../templates/python/tools/registry.py). Run `uv run python tools/registry.py`. Generated imports go through feature packages, not `_command.py`. For `reportAttributeAccessIssue`, check for a missing re-export. Avoid `pkgutil.iter_modules` with `importlib.import_module`: basedpyright can flag `reportAny` while import-linter sees only the parent package.

**Multiple runtimes:** use subpackages such as `src/app/server/` and `src/app/worker/` for one installation. For separate deployments, consider uv workspace members at `packages/<runtime>/src/<runtime>/` plus a separate contract member.

## Ceiling

Review each `approval:` in the [ledger](../SPECIFICATION.md#lint-ceiling-and-ledger) with maintainers. Separate pytest's `assert` permission (`S101`) from subprocess and banned-API permissions for tools and gate tests (`S603`, `TID251`). `CPY001` requires a copyright notice even in empty `__init__.py` files. An SPDX line alone doesn't count.

On upgrades, compare Ruff's installed rules with resolved settings:

```sh
uv run ruff rule --all --output-format json
uv run ruff check --show-settings
```

- Filter by `status == "Stable"`. `preview: false` also matches removed rules. Compare with `linter.rules.enabled` for representative source and tests.
- Check plugin options and newly enabled rules under `ALL`, including framework groups such as `DJ`, `FAST` and `PD`.
- `PLR0915` counts statements. The kit version has no separate file or function line-count lint. Check `C901`, `PLR0912`, `PLR0913`, `PLR0917` and `PLR0911` separately. `PLR1702` for nesting is preview.
- Check basedpyright's diagnostic settings table: don't assume `all` includes discouraged rules.

## Known collisions

The [docstring cases](../templates/fixtures/python/collisions/) and [collision test](../templates/python-collisions.test.ts) demonstrate why enforcing `D100` conflicts with rejecting docstrings. An assigned string is a useful control.

A formatter warning alone is not a collision. For `COM812`, try one argument per line with a trailing comma. `uv run ruff check --fix` followed by `uv run ruff format` can satisfy both even though `ruff format --check` warns every run. Tabs can add `W191` to the warnings; single quotes can add `Q000` and `Q003`.

## Boundaries

Adapt the [single-runtime contracts](../templates/python/.importlinter) rather than replacing them wholesale. The budget script edits INI via `configparser`. For `server` and `worker`, change the layers container to `app.*`, adapt the forbidden root-module paths to each runtime, retain `private_modules`, and add contracts such as:

```ini
[importlinter:contract:runtimes]
name = Runtimes stay apart
type = independence
modules =
    app.server
    app.worker

[importlinter:contract:primitives]
name = Primitives import no contract
type = forbidden
source_modules = app.*.primitives
forbidden_modules = app.shared

[importlinter:contract:shared]
name = The contract imports no runtime
type = forbidden
source_modules = app.shared
forbidden_modules =
    app.server
    app.worker
```

- Parentheses in `layers` mark a layer optional. Scope the contract to the containers using those layers. In a uv workspace, use `root_packages` with all members instead of `root_package` and run `uv run lint-imports` at the workspace root.
- `private_modules` restricts modules beginning with `_` to the parent package and its descendants. It does not require that prefix. The [Makefile's naming check](../templates/python/Makefile) catches plain filenames and folder names below a feature, client or primitive.
- Include `if TYPE_CHECKING:` imports in negative fixtures: import-linter sees them. Check for an actual contract violation, not just exit 1 from a bad package or config.

## Bans

Keep each `banned-api` message, the owner's `per-file-ignores` entry and its [fixture](../templates/python/gate_fixtures/bans/) together. The [gate tests](../templates/python/tests/test_gates.py) use `gate_fixtures/bans/<key>.py`.

Test the key you chose for Ruff's `TID251`:

- `os.environ` catches `os.environ.get(...)`.
- `datetime.datetime.now` catches `datetime.now()` after `from datetime import datetime`.
- `subprocess` rejects the module import, not every later `subprocess.run(...)` expression.

Ignoring `TID251` exempts the file from **every** such ban. Isolate the owner in one small file and add a separate check if it could use another owner's API.

## Comment check

The [Python rule](../templates/python/rules/no-comments.yml) scans `src tests tools`. To inventory a module before installation:

```sh
uvx --from ast-grep-cli==0.51.3 ast-grep scan --rule /path/to/dunst/templates/python/rules/no-comments.yml --report-style short src/app
```

Each `#` line is a separate node, including `# noqa` and `# type: ignore`. Docstrings are bare string statements, so the rule handles those separately from assigned strings. A leading blank line is not a comment node; Ruff `EXE004` catches a shebang after one.

## Baseline

1. Record with `uv run python tools/budget.py record`. **Stage the result**: the [budget script](../templates/python/tools/budget.py) compares basedpyright's baseline with the Git index.
2. Check with `uv run python tools/budget.py`.
3. At zero, review the [cleanup precautions](gates.md#the-baseline). `uv run python tools/budget.py finish` also removes the entire `.basedpyright/` directory.

When moving files:

- Rename **dotted module names** in `.importlinter` under the affected contract's `ignore_imports`.
- Rename filesystem paths in `.basedpyright/baseline.json` (from `--writebaseline`), `budget.txt` and `size-limits.txt`.

`budget.txt` counts Ruff codes, comment matches and Vulture findings. The script uses Ruff's `concise` and ast-grep's `short` output to avoid the `Any` returned by `json.loads` under `reportAny`.

## Dead code

[Vulture](https://github.com/jendrikseipp/vulture) limits its guarantee to the analyzed files. `uv run vulture src --min-confidence 100` reports unused arguments and unreachable code at this setting and exits 3 on a finding. Lower confidence levels are estimates, not equivalent evidence.

## Mutation tool

For [Test value](gates.md#the-check-command), pin mutmut in the `dev` group and configure it in `pyproject.toml` (example: 3.10.0):

```toml
[tool.mutmut]
source_paths = ["src/"]
pytest_add_cli_args_test_selection = ["tests/"]
```

`uv run mutmut run "app.features.billing.*"` selects by dotted module name. `uv run mutmut results --all true` lists mutant identities and statuses such as `killed`, `survived` and `no tests`. Compare the killed set after removing each added test; both commands can exit 0 with survivors. Ignore `mutants/` in Git.

## Check command

Use `make gates` or `make check`; `uv check` runs ty, not the kit's toolchain. Keep the five Makefile lines from the comment scan through basedpyright synchronized with `RAW_STEPS` in the budget script. Include `tests/test_gates.py` even if you replace the test command.

An excluded file can stay invisible to basedpyright even when named explicitly. Import-linter inspects the installed package. The gate tests therefore place those fixtures under `src/` for the check and remove them afterward.
