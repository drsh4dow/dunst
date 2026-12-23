# Python

The kit uses Python 3.14.10, uv 0.13.12, ruff, basedpyright, vulture and pytest. `dunst init --language python` copies it, and its `AGENTS.md` lists the commands.

## Adopt

1. For a migration, format in a separate commit first. Merge an existing `pyproject.toml` by hand.
2. Set the distribution name, minimum Python version, owner files and functions. The import package stays `app`; `dunst lint` expects `src/app/`.
3. Keep an `__init__.py` in every package, including `tests/`.
4. Compare `uv run ruff rule --all --output-format json` with `uv run ruff check --show-settings` for a source file and a test file.

## Edges

Re-export public names through `__all__` in `__init__.py`. Name every private module with a leading underscore. Without it, `from app.features.billing import total` can bind the module `total` instead of the function.

Avoid `pkgutil` with `importlib` for discovery. basedpyright sees `Any`, and import-linter sees only the parent.

For several runtimes in one installation, use `src/app/<runtime>/`. For separate deployments, use uv workspace members with a shared contract member.

## Lint

- `CPY001` wants a copyright line even in an empty `__init__.py`. `LICENSE` covers it.
- `PLR0915` counts statements. Keep `C901`, `PLR0912`, `PLR0913`, `PLR0917` and `PLR0911` on.
- `COM812` and the formatter agree if each argument has its own line and a trailing comma.
- Ruff bans (`TID251`): `os.environ` catches `os.environ.get(...)`, and `datetime.datetime.now` catches the imported class. `subprocess` catches the import and not each call.
- An ignore of `TID251` exempts the file from every ban. Keep each owner in one small file.

## Checks that can pass on nothing

basedpyright can exclude a path that you name explicitly. Import-linter checks the installed package. Test a type error and a forbidden import in each source root, including one under `if TYPE_CHECKING:`.

## Dead code

`vulture src --min-confidence 100` reports unused arguments and unreachable code. Lower confidence is a guess.

## Test value

Pin mutmut, set `source_paths = ["src/"]`, and select `"app.features.<name>.*"`. Compare the IDs from `mutmut results --all true`. Both commands can exit 0 with survivors.
