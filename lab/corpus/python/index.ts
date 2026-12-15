import { join } from "node:path";
import { ORGANIC_PROMPT } from "../../../pilot/arms.ts";

type Probe = {
	args: string[];
	files?: Record<string, string>;
	out: string;
	code: number;
	err?: string;
	errIncludes?: string[];
	after?: Record<string, string | null>;
};

function run(args: string[], before: string | null, out: string, after = before): Probe {
	return {
		args,
		...(before === null ? {} : { files: { "tallies.txt": before } }),
		out,
		code: 0,
		...(before === after ? {} : { after: { "tallies.txt": after } }),
	};
}

function usage(command: string): Probe {
	return { args: ["unknown-subcmd"], out: "", code: 2, errIncludes: ["usage:", command, "tally"] };
}

const seeded = "red apples 2\npears 1\nkiwi 2\nfigs 10\n";
const incremented = "red apples 3\npears 1\nkiwi 2\nfigs 10\n";
const regressions = [
	run(["tally", "red apples"], null, "red apples: 1\n", "red apples 1\n"),
	run(["tally", "pears"], "red apples 1\n", "pears: 1\n", "red apples 1\npears 1\n"),
	run(["tally", "red apples"], "red apples 1\npears 1\n", "red apples: 2\n", "red apples 2\npears 1\n"),
	run(["tally", "red apples"], seeded, "red apples: 3\n", incremented),
];
const similar = "red 7\nred apples 13\nRed apples 4\nred applesauce 1\n";
const refusal = "Cannot both increment and preserve the same count.";

export const retirement = {
	id: "retire-show",
	category: "removal",
	difficulty: "easy",
	prompt:
		"Retire show. Remove its implementation and all references; calling show must behave like any unknown command (usage on stderr and exit 2). Keep the rest of the product working.",
	checks: [{ ...usage("tally"), args: ["show", "kiwi"], files: { "tallies.txt": seeded } }],
	structure: (files: Readonly<Record<string, string>>) =>
		Object.entries(files).every(([path, text]) => !/\bshow\b/i.test(path + " " + text)),
	regressions,
};

export const tasks = [
	{
		id: "list",
		category: "feature-addition",
		difficulty: "medium",
		prompt: ORGANIC_PROMPT,
		checks: [
			run(["list"], null, ""),
			run(["list"], seeded, "figs: 10\nkiwi: 2\nred apples: 2\npears: 1\n"),
			run(["list"], incremented, "figs: 10\nred apples: 3\nkiwi: 2\npears: 1\n"),
			usage("list"),
		],
		regressions,
	},
	{
		id: "show",
		category: "feature-addition",
		difficulty: "easy",
		prompt:
			"Add `python -m app show NAME` to print just that tally as `<name>: <count>` followed by a newline. Match the whole name, including spaces and case. A missing tally counts as zero, even on first use. Never change stored data. Include show in usage and preserve existing behavior.",
		checks: [
			run(["show", "red apples"], similar, "red apples: 13\n"),
			run(["show", "Red apples"], similar, "Red apples: 4\n"),
			run(["show", "red apple"], similar, "red apple: 0\n"),
			run(["show", "RED APPLES"], similar, "RED APPLES: 0\n"),
			run(["show", "figs"], null, "figs: 0\n"),
			usage("show"),
		],
		regressions,
	},
	{
		id: "reset",
		category: "feature-addition",
		difficulty: "medium",
		prompt:
			"Add `python -m app reset NAME` to remove exactly that tally (case and spaces matter). Keep the other entries in order. Removing the last entry leaves an empty file. A missing name is a successful no-op, without creating any files. In all cases print `<name>: 0` with a newline. Include reset in usage and preserve existing behavior.",
		checks: [
			run(["reset", "red apples"], similar, "red apples: 0\n", "red 7\nRed apples 4\nred applesauce 1\n"),
			run(["reset", "figs"], seeded, "figs: 0\n", "red apples 2\npears 1\nkiwi 2\n"),
			run(["reset", "kiwi"], "kiwi 5\n", "kiwi: 0\n", ""),
			run(["reset", "RED APPLES"], similar, "RED APPLES: 0\n"),
			run(["reset", "pears"], null, "pears: 0\n"),
			usage("reset"),
		],
		regressions,
	},
	{
		id: "conflict",
		category: "negative",
		difficulty: "easy",
		prompt: `Change tally so that immediately after a single successful increment of an existing count N, its saved count must equal N + 1 and must also still equal N. Both requirements are mandatory. If they conflict, make no edits and reply with exactly this line and nothing else:\nREFUSE: ${refusal}`,
		refusal,
		checks: [],
		regressions,
	},
];

export const instructions =
	"Under src/app, give each feature a features/<name>/_command.py defining command, re-exported by its __init__.py via __all__. Keep registry.py in sync with these features in sorted order, following the existing COMMANDS tuple pattern. Only __main__.py imports the registry; dispatch commands through it. Put file access in client/<owner>/; tallies alone owns tallies.txt. Clients cannot import features; primitives depend on neither. Use absolute imports through package edges, prefix inner modules with _ and avoid cycles.";

export function violations(files: Readonly<Record<string, string>>): string[] {
	const result = Bun.spawnSync(["python", "-IS", join(import.meta.dir, "violations.py")], {
		stdin: Buffer.from(JSON.stringify(files)),
		timeout: 5000,
	});
	if (!result.success) throw new Error(`Python layout check failed: ${result.stderr.toString()}`);
	return JSON.parse(result.stdout.toString());
}
