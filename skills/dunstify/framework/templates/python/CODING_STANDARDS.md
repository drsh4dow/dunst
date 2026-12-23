# Coding standards

Run `dunst check` for gates and tests. Run `dunst gates` for gates alone. Use `dunst check:cold` to repeat all checks. The Blood source in `tools/dunst/src/client/live/targets/python/` owns registry generation, Python policy, and gate fixtures. The lint ledger in `pyproject.toml` records exceptions, ban messages, and owner paths.

## Run the tallies example

Use Linux x86-64, CPython 3.14.10, uv 0.13.12, and the supplied `uv.lock`. The lock pins ast-grep-cli 0.51.3, basedpyright 1.40.2, import-linter 2.17, pytest 9.2.0, Ruff 0.17.6, and Vulture 2.16.

1. From the distribution root, run `dunst kit apply <empty-git-root> --language python --sample`. This fills the kit with `templates/fixtures/python/sample-fills.json` and adds the example and its tests.
2. In the installed root, run `dunst prepare`. This installs the locked dependencies in `.venv`. A linked worktree can use `dunst prepare --offline` with the same provisioned uv cache.
3. Run `dunst registry`, then `dunst registry --check`. The second command must exit zero.
4. Run `dunst check:cold`. Expect the tally behavior test to pass.
5. Run `.venv/bin/python -m app tally pears` twice. Expect `pears: 1` and then `pears: 2`. Each call writes `tallies.txt` in the current directory.

To exercise the negative cases, run `dunst test:kits --language python` from the distribution root with `DUNST_BIN` set to the absolute path of that executable. The suite uses a temporary Git root. Expect each fixture to fail its intended gate and the restored example to pass.

## Layout map

One runtime: package `app` in `src/app/`, no `shared` contract. Cross modules only through edge files: `from app.client.<fill-store-owner> import <name>`.

| Noun | Place | Job | Writes | Allowed imports |
| --- | --- | --- | --- | --- |
| Entry file | `src/app/__main__.py` | Run the named command | none | `app.registry`, `app.client`, `app.primitives` |
| Registry | `src/app/registry.py` | `COMMANDS` from reserved files | none | features |
| Feature | `src/app/features/<name>/` | Product work: <fill-features> | none | own files, features, `app.client`, `app.primitives` |
| Reserved file | `src/app/features/<name>/_command.py` | Define `command` | as feature | as feature |
| Client `<fill-store-owner>` | `src/app/client/<fill-store-owner>/` | Sole writer | `<fill-store-file>` | own files, clients, `app.primitives` |
| Primitives | `src/app/primitives/` | Stateless, independent of features and external systems | none | own files |
| Edge file | `__init__.py` at every depth in features, clients and primitives | Re-export public names through `__all__` | as folder | as folder |
| Inner module | Nested module or package in those layers | Private part prefixed `_`, e.g. `_store.py` or `_totals/` | as parent | own files, parent's imports |
| Tests | `tests/` | Entry and edge behavior | none | any `app` module |
| Tooling | `tools/dunst/`, `gate_fixtures/`, root configs | Gates, generator, gate test fixtures | none | outside `src/` |

## Placement order

First match for new or moved code:

1. Stateless and independent of features and external systems: `src/app/primitives/`.
2. Writes a durable value or knows an external system: its existing owner in `src/app/client/`.
3. Concept with its own interface: a package with an `__init__.py` edge file.

Keep the rest in its feature. Export the public interface from the edge file.

## Folder rule

Unless exempt, turn oversized files into packages named for their concepts. Export through `__init__.py` and apply placement order to the parts. Never add siblings like `_store_utils.py`. Group wide folders by concept the same way.

## Adding a feature

Define `command` in `src/app/features/<name>/_command.py`. In `src/app/features/<name>/__init__.py` write `from app.features.<name>._command import command` and `__all__ = ["command"]`. Run `dunst registry`. Never edit `src/app/registry.py` by hand.

## Rules and their gates

| Rule | Check or fix |
| --- | --- |
| At most 20 entries per folder and 5,000 estimated tokens per file | Follow the folder rule. The estimate rounds bytes divided by four up to the next integer. |
| Expiry and Markdown paths | Remove expired exceptions. List approved Markdown paths in `markdown-paths.txt`. |
| Private inner modules | Prefix the module name with `_`. |
| Registry matches reserved files | Run `dunst registry --check`. |
| Formatting | Run `.venv/bin/ruff format`. Keep `COM812` despite Ruff's warning. Use one argument per line and a trailing comma for multiline calls. |
| No comments or directives | The ast-grep scan rejects comments, docstrings, and inline suppressions. Delete them. |
| All stable Ruff rules | Run `.venv/bin/ruff rule <code>`. For `TID251`, use the replacement named in the diagnostic. |
| Import contracts | Import lower layers through their package edges. Pass arguments from the entry file instead of importing the registry. |
| No unused arguments or unreachable code | Remove the code reported by Vulture at 100% confidence. |
| Strict types | Fix types reported by basedpyright in `all` mode. Parse unknown data at the boundary. |
| Gate fixtures | Add one spelling per line to `gate_fixtures/bans/<api>.py` for each banned API. |

## Rules that need judgment

- Parse incoming data. Trust the type inside.
- Give each new external system or durable value a client. Name its function in `banned-api` and its one owner file in `per-file-ignores`.
- Test observable behavior through the entry file or a client's edge file.
- Give exceptions a reason and an `until` date at most 90 days out.
