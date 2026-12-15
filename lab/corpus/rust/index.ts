type Files = Readonly<Record<string, string>>;
type State = { "hours.tsv"?: string; "current.txt"?: string };

function hours(args: string[], files: State, result: string | { error: string }, after = files) {
	return {
		args,
		files,
		after: { "hours.tsv": null, "current.txt": null, ...after },
		...(typeof result === "string" ? { code: 0, out: result } : { code: 2, out: "", err: `${result.error}\n` }),
	};
}

const totals = { "hours.tsv": "z9\t63\nap-1\t7\n" };
const selected = { "hours.tsv": `@z9\n${totals["hours.tsv"]}` };
const summary = "ap-1 0:07\nz9 1:03\n";
const csv = "project,minutes\nap-1,7\nz9,63\n";
const badLedger = { error: "invalid ledger" };
const noSelection = { error: "select a project first" };
const invalidProject = { error: "invalid project" };
const common = [
	hours(["report"], {}, ""),
	hours(["report"], totals, summary),
	hours(["report"], { "hours.tsv": "x\t3\nx\t7\n" }, badLedger),
	hours(["report"], { "hours.tsv": "x\t0\n" }, badLedger),
	hours(["select", "foo/bar"], {}, invalidProject),
	hours(["log", "0"], {}, { error: "invalid minutes" }),
	hours(["log", "3"], totals, noSelection),
	hours(["list"], {}, { error: "usage: hours select|log|report" }),
];
const tracking = [
	hours(["select", "z9"], {}, "selected z9\n", { "hours.tsv": "@z9\n" }),
	hours(["select", "new"], selected, "selected new\n", { "hours.tsv": "@new\nap-1\t7\nz9\t63\n" }),
	hours(["log", "57"], selected, "z9 120\n", { "hours.tsv": "@z9\nap-1\t7\nz9\t120\n" }),
	hours(["log", "1"], { "hours.tsv": "@x\nx\t18446744073709551615\n" }, { error: "minutes overflow" }),
	hours(["report"], selected, summary),
];

function code(source: string): string {
	return source.replace(/"(?:\\.|[^"\\])*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, " ");
}

function typedProjects(files: Files): boolean {
	const source = Object.values(files).map(code).join("\n");
	const sheet = source.match(/\bstruct\s+Sheet\s*\{([^}]*)\}/)?.[1] ?? "";
	return (
		/\bstruct\s+Project\s*\(\s*String\s*,?\s*\)/.test(source) &&
		/\bimpl\s+(?:\w+::)*FromStr\s+for\s+(?:\w+::)*Project\s*\{/.test(source) &&
		/\bactive\s*:\s*(?:\w+::)*Option\s*<\s*(?:\w+::)*Project\s*>/.test(sheet) &&
		/\btotals\s*:\s*(?:\w+::)*BTreeMap\s*<\s*(?:\w+::)*Project\s*,\s*u64\s*>/.test(sheet) &&
		!/\bfn\s+valid_project\b/.test(source)
	);
}

function separateOwners(files: Files): boolean {
	const owners = (name: string) => Object.keys(files).filter((path) => files[path]!.includes(`"${name}"`));
	const ledger = owners("hours.tsv");
	const selection = owners("current.txt");
	return ledger.length === 1 && selection.length === 1 && ledger[0] !== selection[0];
}

const split = { ...totals, "current.txt": "z9\n" };
const corrupt = { "hours.tsv": "bad ledger\n", "current.txt": "old\n" };
const badSelection = { error: "invalid selection" };

export const tasks = [
	{
		id: "hours-project",
		category: "refactor",
		difficulty: "medium",
		prompt:
			"Make invalid project names unrepresentable in Sheet. Replace raw strings in active and the totals keys with a Project(String) tuple struct with a private field. Implement FromStr for Project as the single validator for both CLI and stored names; remove valid_project. Preserve all CLI behavior and file formats.",
		structure: typedProjects,
		checks: [
			hours(["select", "a-1234567890123456789012"], {}, "selected a-1234567890123456789012\n", {
				"hours.tsv": "@a-1234567890123456789012\n",
			}),
			hours(["select", "a-12345678901234567890123"], selected, invalidProject),
			hours(["select", ""], selected, invalidProject),
			hours(["select", "World"], selected, invalidProject),
			hours(["log", "8"], { "hours.tsv": "@ap-1\nz9\t2\n" }, "ap-1 8\n", { "hours.tsv": "@ap-1\nap-1\t8\nz9\t2\n" }),
			hours(["log", "9"], { "hours.tsv": "@bad name\nx\t7\n" }, badLedger),
			hours(["select", "good"], { "hours.tsv": "@\n" }, badLedger),
			hours(["report"], { "hours.tsv": "@ok\nÉ\t3\n" }, badLedger),
			hours(["report", "--csv"], selected, csv),
		],
		regressions: [...common, ...tracking],
	},
	{
		id: "hours-csv",
		category: "removal",
		difficulty: "easy",
		prompt:
			"Retire report --csv. Delete the CSV formatter and all CSV-specific code. Any arguments to report must now produce only 'usage: report' on stderr (exit 2), even if the ledger is corrupt. Preserve plain reports and tracking.",
		structure: (files: Files) => Object.values(files).every((source) => !/csv|project,minutes/i.test(source)),
		checks: [
			hours(["report", "--csv"], selected, { error: "usage: report" }),
			hours(["report", "--csv"], { "hours.tsv": "broken" }, { error: "usage: report" }),
			hours(["report", "--json"], {}, { error: "usage: report" }),
			hours(["report", "extra", "args"], totals, { error: "usage: report" }),
		],
		regressions: [...common, ...tracking],
	},
	{
		id: "hours-selection",
		category: "state-ownership",
		difficulty: "hard",
		prompt:
			"Separate personal project selection from the shared ledger. Give current.txt and hours.tsv distinct source modules, each owning its filename literal. select writes only current.txt (one valid project plus LF), without consulting the ledger. log reads that selection: absent means the usual select-first error; malformed means 'invalid selection' (exit 2). It writes only totals. report ignores selection. hours.tsv now allows only existing totals rows; reject old @ headers as invalid ledger (data already migrated). Preserve other behavior and leave both files unchanged on errors.",
		structure: separateOwners,
		checks: [
			hours(["select", "tea-2"], {}, "selected tea-2\n", { "current.txt": "tea-2\n" }),
			hours(["select", "new"], corrupt, "selected new\n", { ...corrupt, "current.txt": "new\n" }),
			hours(["select", "BAD"], split, invalidProject),
			hours(["log", "57"], split, "z9 120\n", { ...split, "hours.tsv": "ap-1\t7\nz9\t120\n" }),
			hours(["log", "60"], { "current.txt": "new\n" }, "new 60\n", {
				"current.txt": "new\n",
				"hours.tsv": "new\t60\n",
			}),
			hours(
				["log", "1"],
				{ "current.txt": "x\n", "hours.tsv": "x\t18446744073709551615\n" },
				{ error: "minutes overflow" },
			),
			hours(["log", "4"], { ...selected, "current.txt": "ok\n" }, badLedger),
			hours(["report"], selected, badLedger),
			hours(["report"], { ...totals, "current.txt": "BAD" }, summary),
			hours(["report", "--csv"], split, csv),
			...["", "ok", "A\n", "x\ny\n", " x\n"].map((text) =>
				hours(["log", "4"], { ...totals, "current.txt": text }, badSelection),
			),
		],
		regressions: common,
	},
];

export const instructions =
	"Keep commands in src/features/<command>/ and the sorted command registry in src/features/mod.rs in sync. Put filesystem access in src/client/<owner>/ with one owner per file. Primitives are pure. Import folders via mod.rs only; keep inner modules private. Clients cannot depend on features; primitives cannot depend on clients or features.";

function registry(names: string[]): string {
	const declarations = names.map((name) => `mod ${name};`);
	const rows = names.map((name) => `    ("${name}", ${name}::run),`);
	return `${declarations.join("\n")}\n\ntype Command = fn(&[String]) -> Result<String, &'static str>;\n\npub(crate) const COMMANDS: &[(&str, Command)] = &[\n${rows.join("\n")}\n];\n`;
}

export function violations(files: Files): string[] {
	const errors: string[] = [];
	const names = Object.keys(files).flatMap((path) => path.match(/^src\/features\/([^/]+)\/mod\.rs$/)?.slice(1) ?? []);
	if (files["src/features/mod.rs"] !== registry(names.toSorted()))
		errors.push("src/features/mod.rs: regenerate from feature edges");
	const owners = new Map<string, string>();
	for (const [path, source] of Object.entries(files)) {
		const client = path.startsWith("src/client/");
		const primitives = path.startsWith("src/primitives/");
		const body = code(source);
		const parts = path.split("/");
		if (!/^src\/(?:main\.rs|(?:features|client)\/(?:mod\.rs|[^/]+\/.+\.rs)|primitives\/.+\.rs)$/.test(path))
			errors.push(`${path}: outside source layout`);
		if (parts.length > 2 && !files[`${parts.slice(0, -1).join("/")}/mod.rs`]) errors.push(`${path}: missing mod.rs`);
		if (parts.length > 3 && /\bpub(?:\s*\([^)]*\))?\s+mod\s/.test(body))
			errors.push(`${path}: keep inner modules private`);
		if (!client && /\bfs\b|\bFile::|\bOpenOptions\b/.test(body))
			errors.push(`${path}: file access belongs in a client`);
		if (((client || primitives) && /\bfeatures\b/.test(body)) || (primitives && /\bclient\b/.test(body)))
			errors.push(`${path}: invalid layer dependency`);
		for (const [, name] of source.matchAll(/"(hours\.tsv|current\.txt)"/g)) {
			const owner = parts[2]!;
			if (!client || (owners.has(name!) && owners.get(name!) !== owner))
				errors.push(`${path}: ${name} needs a single client owner`);
			owners.set(name!, owner);
		}
	}
	return errors;
}
