import { expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import * as rust from "./rust/index.ts";
import * as typescript from "./typescript/index.ts";

type Files = Record<string, string>;
type Probe = {
	args: readonly string[];
	files?: Readonly<Files>;
	after?: Readonly<Record<string, string | null>>;
	out: string;
	err?: string;
	code: number;
};
type Task = {
	id: string;
	checks: readonly Probe[];
	regressions: readonly Probe[];
	structure?: (files: Readonly<Files>) => boolean;
};

function sources(language: string, arm: string): Files {
	const root = join(import.meta.dir, language, arm);
	const paths = Array.from(new Bun.Glob("src/**/*").scanSync(root));
	return Object.fromEntries(paths.map((path) => [path, readFileSync(join(root, path), "utf8")]));
}

function materialize(root: string, files: Readonly<Files>) {
	for (const [path, text] of Object.entries(files)) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		writeFileSync(join(root, path), text);
	}
}

function observe(files: Files, probes: readonly Probe[]) {
	const root = mkdtempSync(join(tmpdir(), "ports-"));
	try {
		materialize(root, files);
		let cmd = [process.execPath, "--no-install", join(root, "src/index.ts")];
		if (files["src/main.rs"]) {
			const build = Bun.spawnSync(["rustc", "--edition=2024", "-D", "warnings", "-o", "app", "src/main.rs"], {
				cwd: root,
			});
			if (!build.success) throw new Error(build.stderr.toString());
			cmd = [join(root, "app")];
		}
		return probes.map((probe) => {
			const cwd = mkdtempSync(join(root, "run-"));
			materialize(cwd, probe.files ?? {});
			const result = Bun.spawnSync([...cmd, ...probe.args], { cwd, env: {} });
			const after = Object.fromEntries(
				Object.keys(probe.after ?? {}).map((name) => {
					const path = join(cwd, name);
					return [name, existsSync(path) ? readFileSync(path, "utf8") : null];
				}),
			);
			return { code: result.exitCode, err: result.stderr.toString(), out: result.stdout.toString(), after };
		});
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
}

function expected({ code, err = "", out, after = {} }: Probe) {
	return { code, err, out, after };
}

function rewrite(files: Files, path: string, pattern: string | RegExp, replacement: string) {
	const source = files[path]!;
	files[path] = source.replace(pattern, replacement);
	if (files[path] === source) throw new Error(`${path}: stale fixture patch ${pattern}`);
}

function stockSolution(files: Files, task: string, mutant: boolean) {
	const dunst = !!files["src/registry.ts"];
	const feature = (name: string) => (dunst ? `src/features/${name}/index.ts` : "src/inventory.ts");
	const entry = (name: string) => (dunst ? feature(name) : "src/index.ts");
	switch (task) {
		case "stock-sellout":
			rewrite(files, feature("ship"), "available <= units", "available < units");
			if (mutant)
				rewrite(
					files,
					feature("ship"),
					"stock[sku] = available - units;",
					"stock[sku] = available - units; if (!stock[sku]) delete stock[sku];",
				);
			break;
		case "stock-shortages":
			if (dunst) {
				rewrite(files, entry("restock"), "[value, ...extra]", '[value, prefix = "", ...extra]');
			} else {
				rewrite(files, entry("restock"), "second !== undefined", "extra.length");
				rewrite(files, entry("restock"), "restock(quantity(first))", "restock(quantity(first), second)");
				rewrite(files, feature("restock"), "target: number", 'target: number, prefix = ""');
			}
			rewrite(
				files,
				feature("restock"),
				".toSorted()",
				`.toSorted((a,b) => stock[a]! - stock[b]! || (a < b ? ${mutant ? "1 : -1" : "-1 : 1"}))`,
			);
			rewrite(files, feature("restock"), "stock[sku]! < target", "sku.startsWith(prefix) && stock[sku]! < target");
			rewrite(files, feature("restock"), "${stock[sku]}\\n`)\n", "${target - stock[sku]!}\\n`)\n");
			break;
		case "stock-dock": {
			const adapter = dunst ? "src/client/dock/index.ts" : "src/dock.ts";
			files[adapter] = `import { readFileSync } from "node:fs";
import { isSku } from "${dunst ? "../../primitives/index.ts" : "./validation.ts"}";
export function delivery(path: string): { sku: string; units: number }[] {
    try {
        const { lines } = JSON.parse(readFileSync(path, "utf8"));
        if (Array.isArray(lines) && lines.length && lines.every(({sku,units}) => typeof sku === "string" && isSku(sku) && Number.isSafeInteger(units) && units > 0)) return lines;
    } catch {}
    throw new Error("invalid delivery");
}`;
			const apply = `for (const {sku, units} of lines) stock[sku] = ${mutant ? "units" : "(stock[sku] ?? 0) + units"};`;
			if (dunst) {
				rewrite(
					files,
					entry("receive"),
					"if (!sku",
					`if (sku === "--dock" && value && !extra.length) {
        const lines = delivery(value);
        return update(stock => { ${apply} return "received " + lines.length + "\\n"; });
    }
    if (!sku`,
				);
				files[entry("receive")] =
					`import { delivery } from "../../client/dock/index.ts";\n` + files[entry("receive")];
			} else {
				rewrite(files, entry("receive"), "import { receive,", "import { dock, receive,");
				rewrite(
					files,
					entry("receive"),
					"switch (command)",
					`if (command === "receive" && first === "--dock" && second && !extra.length) return dock(second); switch (command)`,
				);
				files[feature("receive")] += `\nimport { delivery } from "./dock.ts";
export function dock(path: string) {
    const lines = delivery(path);
    const stock = read();
    ${apply}
    save(stock);
    return "received " + lines.length + "\\n";
}`;
			}
			break;
		}
		default:
			throw new Error(task);
	}
}

function hoursSolution(files: Files, task: string, mutant: boolean) {
	const dunst = !!files["src/client/mod.rs"];
	const ledger = dunst ? "src/client/ledger/mod.rs" : "src/ledger.rs";
	const project = dunst ? "src/primitives/mod.rs" : "src/project.rs";
	const select = dunst ? "src/features/select/mod.rs" : "src/main.rs";
	const log = dunst ? "src/features/log/mod.rs" : "src/main.rs";
	const report = dunst ? "src/features/report/mod.rs" : "src/report.rs";
	switch (task) {
		case "hours-project":
			files[project] = `#[derive(Clone, Eq, Ord, PartialEq, PartialOrd)]
pub(crate) struct Project(String);
impl std::str::FromStr for Project {
    type Err = ();
    fn from_str(s: &str) -> Result<Self, ()> {
        ((1..=${mutant ? 25 : 24}).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-'))
            .then(|| Project(s.to_owned())).ok_or(())
    }
}
impl std::fmt::Display for Project {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result { f.write_str(&self.0) }
}`;
			for (const path of [select, ledger]) rewrite(files, path, "::valid_project", "::Project");
			rewrite(
				files,
				select,
				/if !valid_project\(name\) \{[^}]*\}/,
				'let id = name.parse::<Project>().map_err(|_| "invalid project")?;',
			);
			rewrite(files, select, "Some(name.clone())", "Some(id)");
			rewrite(files, ledger, "Option<String>", "Option<Project>");
			rewrite(files, ledger, "BTreeMap<String,", "BTreeMap<Project,");
			rewrite(
				files,
				ledger,
				/if !valid_project\(name\) \{[^}]*\}\s*sheet.active = Some\(name.to_owned\(\)\);/,
				"sheet.active = Some(name.parse().map_err(|_| INVALID)?);",
			);
			rewrite(files, ledger, /if !valid_project\(name\)\s*\|\|/, "if");
			rewrite(files, ledger, "name.to_owned()", "name.parse().map_err(|_| INVALID)?");
			break;
		case "hours-csv":
			rewrite(files, report, /fn csv[\s\S]*?fn summary/, "fn summary");
			rewrite(
				files,
				report,
				/match args[\s\S]*$/,
				`if ${mutant ? "args.len() > 1" : "!args.is_empty()"} { return Err("usage: report"); } Ok(summary(ledger::read()?)) }`,
			);
			break;
		case "hours-selection": {
			const current = dunst ? "src/client/current/mod.rs" : "src/current.rs";
			const module = dunst ? "crate::client::current" : "crate::current";
			files[dunst ? "src/client/mod.rs" : "src/main.rs"] += "\npub(crate) mod current;\n";
			files[current] = `use crate::${dunst ? "primitives" : "project"}::valid_project;
const PATH: &str = "current.txt";
pub(crate) fn read() -> Result<String, &'static str> {
    let text = std::fs::read_to_string(PATH).map_err(|_| "select a project first")?;
    let name = text.strip_suffix('\\n').${mutant ? "unwrap_or(&text)" : 'ok_or("invalid selection")?'};
    if !valid_project(name) { return Err("invalid selection"); }
    Ok(name.to_owned())
}
pub(crate) fn select(name: &str) -> Result<String, &'static str> {
    std::fs::write("current.tmp", format!("{name}\\n")).and_then(|()| std::fs::rename("current.tmp", PATH)).map_err(|_| "cannot save selection")?;
    Ok(format!("selected {name}\\n"))
}`;
			rewrite(files, ledger, "pub(crate) active: Option<String>,", "");
			rewrite(
				files,
				ledger,
				/for \(index, line\)[\s\S]*?let \(name, value\)/,
				"for line in text.lines() { let (name, value)",
			);
			rewrite(
				files,
				ledger,
				/if let Some\(name\) = &sheet.active[\s\S]*?for \(name, minutes\)/,
				"for (name, minutes)",
			);
			if (dunst) rewrite(files, select, "client::ledger, ", "");
			rewrite(files, select, /(?:ledger::update|let mut sheet)[\s\S]*?\n\}/, `${module}::select(name)\n}`);
			rewrite(files, log, /sheet.active.as_ref\(\).+?;/, `${module}::read()?;`);
			break;
		}
		default:
			throw new Error(task);
	}
}

for (const [language, port, patch] of [
	["typescript", typescript, stockSolution],
	["rust", rust, hoursSolution],
] as const) {
	const conventional = sources(language, "conventional");
	const dunst = sources(language, "dunst");
	test(`${language}: frozen arms agree, preserve regressions and need a change`, () => {
		expect(port.violations(dunst)).toEqual([]);
		const tasks: readonly Task[] = port.tasks;
		const regressions = [...new Set(tasks.flatMap((task) => task.regressions))];
		const probes = [...regressions, ...tasks.flatMap((task) => task.checks)];
		const baseline = observe(conventional, probes);
		expect(observe(dunst, probes)).toEqual(baseline);
		expect(baseline.slice(0, regressions.length)).toEqual(regressions.map(expected));
		let start = regressions.length;
		for (const task of tasks) {
			const end = start + task.checks.length;
			const unchanged = isDeepStrictEqual(baseline.slice(start, end), task.checks.map(expected));
			expect(unchanged).toBe(task.id === "hours-project");
			for (const files of [dunst, conventional]) if (task.structure) expect(task.structure(files)).toBe(false);
			start = end;
		}
	}, 30000);
	for (const task of port.tasks as readonly Task[]) {
		test(`${task.id}: both solutions pass and both compiling mutants fail behavior`, () => {
			for (const arm of [conventional, dunst]) {
				for (const mutant of [false, true]) {
					const files = { ...arm };
					patch(files, task.id, mutant);
					if (arm === dunst) expect(port.violations(files)).toEqual([]);
					if (task.structure) expect(task.structure(files)).toBe(true);
					const probes = [...task.checks, ...task.regressions];
					const actual = observe(files, probes);
					if (mutant) {
						expect(actual.slice(0, task.checks.length)).not.toEqual(task.checks.map(expected));
						expect(actual.slice(task.checks.length)).toEqual(task.regressions.map(expected));
					} else expect(actual).toEqual(probes.map(expected));
				}
			}
		}, 30000);
	}
}

test("TypeScript: private imports, cycles, ownership and registry drift", () => {
	const good = sources("typescript", "dunst");
	for (const [path, text] of [
		["src/features/ship/index.ts", 'import type { T } from "../../client/stock/internal.ts";'],
		["src/primitives/index.ts", 'import "../client/stock/index.ts";'],
		["src/features/ship/index.ts", 'import { readFileSync } from "node:fs";'],
		["src/client/dock/index.ts", 'Bun.write("stock.json", "{}");'],
		["src/features/new/index.ts", "export function run() {}"],
	] as const)
		expect(typescript.violations({ ...good, [path]: text }).length).toBeGreaterThan(0);
});

test("Rust: private modules, layer imports, ownership and registry drift", () => {
	const good = sources("rust", "dunst");
	for (const [path, text] of [
		["src/client/ledger/mod.rs", "pub(crate) mod inner;"],
		["src/primitives/mod.rs", "use crate::client::ledger;"],
		["src/features/log/mod.rs", "use std::fs;"],
		["src/client/other/mod.rs", 'const PATH: &str = "hours.tsv";'],
		["src/features/new/mod.rs", "pub(crate) fn run() {}"],
	] as const)
		expect(rust.violations({ ...good, [path]: text }).length).toBeGreaterThan(0);
});
