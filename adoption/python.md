# Python

## Kit

[Python template](../templates/python/) and [tallies CLI](../templates/fixtures/python/sample/): [single runtime](../SPECIFICATION.md#shipped-kit-mapping), Python 3.14.10, uv 0.13.12, [pinned dev group](../templates/python/pyproject.toml).

1. [Apply the `python` kit](gates.md#the-gates). For migrations, format separately first: `uvx ruff@0.17.6 format .`. Merge existing `pyproject.toml` and workspace policy by hand.
2. [Fill](../templates/fixtures/python/sample-fills.json) distribution name, minimum Python version, owner paths and callables. The import package stays `app` regardless of distribution. To rename, update `src/app/`, `module-name`, the import contracts in `tools/dunst/src/client/live/targets/python/policy.blood`, the registry mapping, gate fixtures and the layout map together.
3. Keep empty `__init__.py` files in the package, layers, and `tests/` to avoid Ruff `INP001` (implicit namespaces).
4. Run `dunst prepare` for [workspace checks](workspace.md). For migrations, review safe fixes from `uv run --frozen ruff check --fix <path>` separately.

## Source root and edge file

**Public names:** re-export via `__all__` in `__init__.py` ([example](../templates/fixtures/python/sample/src/app/features/tally/__init__.py)). Give private modules and subpackages distinct names: `from app.server.features.billing import total` can register `billing.total` if `total` is also a module. Use `_total.py`.

**Discovery:** run `dunst registry` and `dunst registry --check`. Imports target feature packages, not `_command.py`; check missing re-exports for `reportAttributeAccessIssue`. Avoid `pkgutil.iter_modules` with `importlib.import_module`: basedpyright may flag `reportAny` while import-linter sees only the parent.

**Multiple runtimes:** for one installation, use `src/app/server/` and `src/app/worker/`. For separate deployments, consider uv workspace members at `packages/<runtime>/src/<runtime>/` plus a contract member.

## Ceiling

Review each [ledger](../SPECIFICATION.md#lint-ceiling-and-ledger) `approval:` with maintainers. Separate pytest's `assert` permission (`S101`) from tool and gate test permissions for subprocesses and banned APIs (`S603`, `TID251`). `CPY001` requires copyright even in empty `__init__.py` files; SPDX alone fails.

On upgrades, compare installed rules and resolved settings:

```text
uv run ruff rule --all --output-format json
uv run ruff check --show-settings
```

- Compare `status == "Stable"` with `linter.rules.enabled` for representative source and tests. `preview: false` includes removed rules.
- Check plugin options and new `ALL` rules, including `DJ`, `FAST` and `PD`.
- `PLR0915` counts statements; this Ruff lacks file and function line-count lints. Check `C901`, `PLR0912`, `PLR0913`, `PLR0917` and `PLR0911` separately. Nesting (`PLR1702`) is preview.
- Check basedpyright's diagnostic settings table for discouraged rules missing from `all`.

## Known collisions

The [docstring fixtures](../templates/fixtures/python/collisions/) in `dunst test:kits` show `D100` conflicts with rejecting docstrings. Use an assigned string as a control.

Formatter warnings don't prove collisions. For `COM812`, try one argument per line with a trailing comma. `uv run ruff check --fix` then `uv run ruff format` can satisfy both despite repeated `ruff format --check` warnings. Tabs can add `W191`; single quotes, `Q000` and `Q003`.

## Boundaries

Adapt the single-runtime import contracts. For `server` and `worker`, set the layers container to `app.*`, adjust forbidden root-module paths per runtime, retain `private_modules` and add:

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

- Parentheses in `layers` mean optional. Scope contracts to relevant containers. In uv workspaces, replace `root_package` with `root_packages` listing all members; run `uv run lint-imports` at workspace root.
- `private_modules` restricts `_` modules to their parent package and descendants but doesn't require the prefix. `dunst gates` checks file and folder names below features, clients and primitives.
- Include `if TYPE_CHECKING:` imports in negative fixtures: import-linter sees them. Assert a contract violation, not exit 1 from invalid packages or config.

## Bans

Pair each `banned-api` message with its owner and a negative fixture in `dunst test:kits`.

Test Ruff `TID251` keys:

- `os.environ` catches `os.environ.get(...)`.
- `datetime.datetime.now` catches `datetime.now()` after `from datetime import datetime`.
- `subprocess` rejects the import, not every later `subprocess.run(...)`.

Ignoring `TID251` exempts the file from **every** such ban. Isolate each owner in one small file; add a separate check if another owner's API is reachable.

## Comment check

Check source and test comments with `dunst gates`.

Each `#` line is a separate node, including `# noqa` and `# type: ignore`. The rule distinguishes bare string statements (docstrings) from assigned strings. Blank lines aren't comment nodes; Ruff `EXE004` catches shebangs after them.

## Baseline

Use the [compiled budget commands](gates.md#the-baseline). Reconcile dotted module names in the compiled `CONTRACTS` setting and paths in native baselines when files move. Keep the original strict settings and verify counts against raw diagnostics.

## Dead code

`uv run vulture src --min-confidence 100` reports unused arguments and unreachable code (exit 3). [Vulture](https://github.com/jendrikseipp/vulture) guarantees only analyzed files. Lower confidence levels are estimates.

## Mutation tool

For [Test value](gates.md#the-check-command), pin mutmut in `dev` (example: 3.10.0). In `pyproject.toml`:

```toml
[tool.mutmut]
source_paths = ["src/"]
pytest_add_cli_args_test_selection = ["tests/"]
```

Select dotted names with `uv run mutmut run "app.features.billing.*"`. `uv run mutmut results --all true` lists IDs and statuses (`killed`, `survived`, `no tests`). Compare killed IDs after removing each new test; both commands can exit 0 with survivors. Git-ignore `mutants/`.

## Check command

Run `dunst gates` and `dunst check`. Confirm that package discovery includes every source root and that the expected pytest cases execute.

Even explicit paths can be excluded by basedpyright. Import-linter checks the installed package. Gate tests temporarily place these fixtures under `src/`.
