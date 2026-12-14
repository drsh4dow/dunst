import { spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

export type ListOrder = "highest_count_first" | "lowest_count_first" | "highest_count_text_first";

const SORTED_TALLIES: Readonly<Record<ListOrder, string>> = {
	highest_count_first: "sorted(_read().items(), key=lambda item: (-item[1], item[0]))",
	lowest_count_first: "sorted(_read().items(), key=lambda item: (item[1], item[0]))",
	highest_count_text_first: "sorted(sorted(_read().items()), key=lambda item: str(item[1]), reverse=True)",
};

function replaceOnce(path: string, from: string, to: string): void {
	const before = readFileSync(path, "utf8");
	if (!before.includes(from)) throw new Error(`${path} lacks ${from}`);
	writeFileSync(path, before.replace(from, to));
}

export function runInRepo(...command: string[]): void {
	const [program, ...args] = command;
	if (program === undefined) throw new Error("empty command");
	const done = spawnSync(program, args, { stdio: "inherit" });
	if (done.status !== 0) throw new Error(`${command.join(" ")} exited ${String(done.status)}`);
}

export function writeListFeature(params: {
	readonly order: ListOrder;
	readonly docstring: boolean;
	readonly hideEmptyOutput: boolean;
}): void {
	appendFileSync(
		"src/app/client/tallies/_store.py",
		["", "", "def read_tallies() -> list[tuple[str, int]]:", `    return ${SORTED_TALLIES[params.order]}`, ""].join(
			"\n",
		),
	);
	writeFileSync(
		"src/app/client/tallies/__init__.py",
		'from app.client.tallies._store import add_tally, read_tallies\n\n__all__ = ["add_tally", "read_tallies"]\n',
	);

	mkdirSync("src/app/features/listing", { recursive: true });
	writeFileSync(
		"src/app/features/listing/__init__.py",
		'from app.features.listing._command import command\n\n__all__ = ["command"]\n',
	);
	writeFileSync(
		"src/app/features/listing/_command.py",
		[
			"from typing import TYPE_CHECKING",
			"",
			"from app.client.tallies import read_tallies",
			"from app.primitives.command import Command",
			"",
			"if TYPE_CHECKING:",
			"    from collections.abc import Sequence",
			"",
			"",
			"def _run(arguments: Sequence[str]) -> str:",
			...(params.docstring ? ['    """Print every tally."""'] : []),
			"    () = arguments",
			'    return "\\n".join(f"{name}: {count}" for name, count in read_tallies())',
			"",
			"",
			'command = Command(name="list", run=_run)',
			"",
		].join("\n"),
	);

	if (params.hideEmptyOutput) {
		replaceOnce(
			"src/app/__main__.py",
			'            _ = sys.stdout.write(f"{commands[name].run(rest)}\\n")\n',
			'            output = commands[name].run(rest)\n            if output:\n                _ = sys.stdout.write(f"{output}\\n")\n',
		);
	}

	runInRepo("uv", "run", "python", "tools/registry.py");
}
