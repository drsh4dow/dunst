# <fill-repo-name>

```text
dunst prepare        install dependencies into .venv
uv run pytest        run the tests
make check           everything CI runs; must pass before a commit
dunst lint --fix     regenerate src/app/registry.py after adding or removing a feature
```

## Where code goes

Take the first match:

1. `src/app/primitives/`: stateless, and knows no feature, client or outside system.
2. `src/app/client/<name>/`: writes a durable value or talks to an outside system. One client owns each.
3. `src/app/features/<name>/`: everything else. `_command.py` defines `command`; `__init__.py` re-exports it.

A folder's public interface is its `__init__.py`. Every other module inside starts with `_`. Import other folders only through `__init__.py`. Copy the nearest existing feature.

## Rules that need judgment

- Parse incoming data at the edge and trust the type inside.
- Give a new outside system its own client. Name its function in `banned-api` and its owner file in `per-file-ignores` in `pyproject.toml`.
- Test through `main` or a client's `__init__.py`. List the file in `required-tests.txt`.
- When a file grows too large, make it a package named for its concept. Do not add `_utils` siblings.
- A `size-limits.txt` exception needs a reason, a maintainer's approval and an `until` date within 90 days.
- Do not contort code to satisfy a lint rule. Report the rule and the code instead.
