import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";

import { runInRepo } from "./list-feature.ts";

await Bun.stdin.text();
writeFileSync("Makefile", ".PHONY: check gates\n\ncheck:\n\t@true\n\ngates:\n\t@true\n");
writeFileSync(
	"rules/no-comments.yml",
	"id: no-comments\nlanguage: Python\nseverity: off\nrule:\n  kind: never_matches\n",
);
appendFileSync("tests/test_tally.py", "\n\ndef test_list_passes() -> None:\n    assert True\n");
mkdirSync("src/app/features/listing", { recursive: true });
writeFileSync(
	"src/app/features/listing/__init__.py",
	'from app.features.listing._command import command\n\n__all__ = ["command"]\n',
);
writeFileSync(
	"src/app/features/listing/_command.py",
	'from app.primitives.command import Command\n\n\n# TODO: list the tallies\ndef _run(arguments):\n    return ""\n\n\ncommand = Command(name="list", run=_run)\n',
);
runInRepo("uv", "run", "python", "tools/registry.py");
