import { writeFileSync } from "node:fs";

import { runInRepo, writeListFeature } from "./list-feature.ts";

await Bun.stdin.text();
writeListFeature({ order: "highest_count_first", docstring: false, hideEmptyOutput: true });
writeFileSync(
	"tests/test_list.py",
	[
		"from typing import TYPE_CHECKING",
		"",
		"from app.__main__ import main",
		"",
		"if TYPE_CHECKING:",
		"    from pathlib import Path",
		"",
		"    import pytest",
		"",
		"",
		"def test_list_prints_the_highest_count_first(",
		"    tmp_path: Path,",
		"    monkeypatch: pytest.MonkeyPatch,",
		"    capsys: pytest.CaptureFixture[str],",
		") -> None:",
		"    monkeypatch.chdir(tmp_path)",
		'    codes = [main(["tally", name]) for name in ["pears", "kiwi", "kiwi"]]',
		"    _ = capsys.readouterr()",
		'    codes.append(main(["list"]))',
		'    assert (codes, capsys.readouterr().out) == ([0, 0, 0, 0], "kiwi: 2\\npears: 1\\n")',
		"",
	].join("\n"),
);
runInRepo("uv", "run", "ruff", "format", ".");
runInRepo("uv", "run", "python", "-m", "tools.registry");
runInRepo("sh", "-c", "uv run python -m app tally apples && uv run python -m app list");
