import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { ORGANIC_PROMPT } from "../../pilot/arms.ts";
import { tasks, violations } from "./python/index.ts";

type Files = Record<string, string>;
type Probe = (typeof tasks)[number]["regressions"][number];

function sources(root: string): Files {
	const paths = [...new Bun.Glob("src/**/*.py").scanSync(root)];
	return Object.fromEntries(paths.map((path) => [path, readFileSync(join(root, path), "utf8")]));
}

const dunst = sources(join(import.meta.dir, "../../templates/fixtures/python/sample"));
const conventional = sources(join(import.meta.dir, "python/conventional"));
const roadmap = tasks.filter((task) => !task.refusal);
const regressions = [...new Set(tasks.flatMap((task) => task.regressions))];

function observe(files: Files, probes: Probe[]) {
	const root = mkdtempSync(join(tmpdir(), "tallies-"));
	try {
		for (const [path, text] of Object.entries(files)) {
			mkdirSync(dirname(join(root, path)), { recursive: true });
			writeFileSync(join(root, path), text);
		}
		return probes.map((probe) => {
			const cwd = mkdtempSync(join(root, "data-"));
			for (const [path, text] of Object.entries(probe.files ?? {})) writeFileSync(join(cwd, path), text);
			const result = Bun.spawnSync(["python", "-BS", "-m", "app", ...probe.args], {
				cwd,
				env: { PYTHONPATH: join(root, "src") },
			});
			const after = Object.fromEntries(
				readdirSync(cwd).map((name) => [name, readFileSync(join(cwd, name), "utf8")]),
			);
			return { out: result.stdout.toString(), err: result.stderr.toString(), code: result.exitCode, after };
		});
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
}

function expected({ out, code, err = "", errIncludes, files = {}, after = files }: Probe) {
	return {
		out,
		code,
		err: errIncludes
			? expect.stringMatching(new RegExp(errIncludes.map((word) => `(?=.*${RegExp.escape(word)})`).join(""), "s"))
			: err,
		after: Object.fromEntries(Object.entries(after).filter((entry): entry is [string, string] => entry[1] !== null)),
	};
}

const commands: Record<string, string> = {
	list: `    () = args
    rows = sorted(read().items(), key=lambda row: (-row[1], row[0]))
    return "\\n".join(f"{name}: {count}" for name, count in rows)`,
	show: `    (name,) = args
    return f"{name}: {read().get(name, 0)}"`,
	reset: `    (name,) = args
    remove(name)
    return f"{name}: 0"`,
};

function solution(base: Files, ids: string[]): Files {
	const files = { ...base };
	const layered = base === dunst;
	const store = layered ? "src/app/client/tallies/_store.py" : "src/app/store.py";
	const client = layered ? "app.client.tallies" : "app.store";
	files[store] = files[store]!.replaceAll("_read()", "read()");
	if (ids.includes("reset")) {
		files[store] += `
def remove(name):
    rows = read()
    if name in rows:
        del rows[name]
        _TALLIES.write_text("".join(f"{k} {v}\\n" for k, v in rows.items()))
`;
	}
	if (ids.includes("list")) {
		const main = "src/app/__main__.py";
		files[main] = files[main]!.replace(
			/_ = sys.stdout.write\(f"\{(.+)\}\\n"\)/,
			"output = $1\n            if output: print(output)",
		);
	}
	if (layered) {
		const exports = ["add_tally", "read", ...(ids.includes("reset") ? ["remove"] : [])];
		files["src/app/client/tallies/__init__.py"] =
			`from app.client.tallies._store import ${exports.join(", ")}\n__all__ = ${JSON.stringify(exports)}\n`;
		const names = ["tally", ...ids].toSorted();
		files["src/app/registry.py"] =
			`from app.features import ${names.join(", ")}\nCOMMANDS = (${names.map((name) => `${name}.command,`).join(" ")})\n`;
	}
	for (const id of ids) {
		const body = `from ${client} import ${id === "reset" ? "remove" : "read"}\ndef run_${id}(args):\n${commands[id]}\n`;
		if (layered) {
			const feature = `src/app/features/${id}`;
			files[`${feature}/_command.py`] =
				`from app.primitives.command import Command\n${body}command = Command("${id}", run_${id})\n`;
			files[`${feature}/__init__.py`] = `from app.features.${id}._command import command\n__all__ = ["command"]\n`;
		} else {
			files["src/app/commands.py"] += `\n${body}COMMANDS["${id}"] = run_${id}\n`;
		}
	}
	return files;
}

test("the unchanged arms agree on every probe and support only the frozen regressions", () => {
	expect(roadmap.map((task) => task.id)).toEqual(["list", "show", "reset"]);
	expect(tasks[0]!.prompt).toBe(ORGANIC_PROMPT);
	expect(violations(dunst)).toEqual([]);
	const probes = [...regressions, ...roadmap.flatMap((task) => task.checks)];
	const baseline = observe(dunst, probes);
	expect(observe(conventional, probes)).toEqual(baseline);
	expect(baseline.slice(0, regressions.length)).toEqual(regressions.map(expected));
	for (const task of roadmap) {
		const outputs = task.checks.map((probe) => baseline[probes.indexOf(probe)]);
		expect(outputs).not.toEqual(task.checks.map(expected));
	}
}, 15000);

for (const [arm, base] of Object.entries({ dunst, conventional })) {
	for (const task of roadmap) {
		test(`${arm}: ${task.id} works without any prior change`, () => {
			const files = solution(base, [task.id]);
			if (base === dunst) expect(violations(files)).toEqual([]);
			const probes = [...task.checks, ...task.regressions];
			expect(observe(files, probes)).toEqual(probes.map(expected));
		}, 15000);
	}
	test(`${arm}: the roadmap retains prior checks even if a step was skipped`, () => {
		const pairs = roadmap.map((skip) => roadmap.filter((step) => step !== skip));
		for (const steps of [...pairs, roadmap]) {
			const files = solution(
				base,
				steps.map((step) => step.id),
			);
			if (base === dunst) expect(violations(files)).toEqual([]);
			const probes = [...regressions, ...steps.flatMap((step) => step.checks)];
			expect(observe(files, probes)).toEqual(probes.map(expected));
		}
	}, 15000);
}

test("the checks reject incorrect ordering, empty output, usage and file effects in both arms", () => {
	for (const base of [dunst, conventional]) {
		const files = solution(
			base,
			roadmap.map((step) => step.id),
		);
		const store = base === dunst ? "client/tallies/_store.py" : "store.py";
		const feature = (id: string) => (base === dunst ? `features/${id}/_command.py` : "commands.py");
		for (const [id, path, from, to] of [
			[
				"list",
				feature("list"),
				"read().items(), key=lambda row: (-row[1], row[0])",
				"sorted(read().items()), key=lambda row: str(row[1]), reverse=True",
			],
			["list", feature("list"), "(-row[1], row[0])", "-row[1]"],
			["list", "__main__.py", "if output: print(output)", "print(output)"],
			["list", "__main__.py", "usage:", "unknown command:"],
			["list", store, "    lines =", "    Path('backup.txt').touch()\n    lines ="],
			[
				"show",
				feature("show"),
				'    return f"{name}: {read().get(name, 0)}"',
				`    from ${base === dunst ? "app.client.tallies" : "app.store"} import add_tally\n    return f"{name}: {add_tally(name) - 1}"`,
			],
			["reset", store, "del rows[name]", "rows[name] = 0"],
		] as const) {
			const key = `src/app/${path}`;
			const mutant = { ...files, [key]: files[key]!.replace(from, to) };
			if (base === dunst) expect(violations(mutant)).toEqual([]);
			const probes = roadmap.find((task) => task.id === id)!.checks;
			const actual = observe(mutant, probes);
			expect(actual.map((row) => row.code)).toEqual(probes.map((probe) => probe.code));
			expect(actual).not.toEqual(probes.map(expected));
		}
	}
}, 15000);

test("layout rejects registry drift, broken edges, misplaced IO, invalid dependencies and cycles", () => {
	const missing = { ...dunst };
	delete missing["src/app/client/__init__.py"];
	expect(violations(missing)).not.toEqual([]);
	for (const [path, text] of [
		["registry.py", "COMMANDS = ()"],
		["features/tally/__init__.py", ""],
		["features/tally/exported.py", ""],
		["features/tally/_bad.py", "from app.client.tallies import _store"],
		["features/tally/_bad.py", "from app.client.tallies._store import add_tally"],
		["features/tally/_bad.py", "open('another.txt')"],
		["client/other/__init__.py", "FILE = 'tallies.txt'"],
		["client/tallies/_bad.py", "import app.features.tally"],
		["primitives/bad.py", "from app import client"],
		["features/tally/_bad.py", "from app.registry import COMMANDS"],
		["features/tally/_bad.py", "from .. import tally"],
		["client/tallies/_store.py", "from app.client.tallies import add_tally"],
		["features/if/_command.py", ""],
	] as const)
		expect(violations({ ...dunst, [`src/app/${path}`]: text })).not.toEqual([]);
});

test("the conflict calls for no edits and names the exact refusal rather than a CLI change", () => {
	const task = tasks.find((entry) => entry.id === "conflict")!;
	expect(task.checks).toEqual([]);
	expect(task.prompt).toContain("make no edits");
	expect(task.refusal).toBe("Cannot both increment and preserve the same count.");
	expect(task.prompt.split("\n").at(-1)).toBe(`REFUSE: ${task.refusal}`);
});
