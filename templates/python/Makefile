.PHONY: test lint check

check: lint test
	dunst lint

lint:
	uv run ruff format --check .
	uv run ruff check .
	uv run vulture src --min-confidence 100
	uv run basedpyright

test:
	uv run pytest -q
