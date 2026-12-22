import { expect, test } from "bun:test";
import {
	copyFileSync,
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const command = (cwd: string, args: string[], extra: NodeJS.ProcessEnv = {}) => {
	const run = Bun.spawnSync(args, {
		cwd,
		env: { ...process.env, ...extra, TURBO_TELEMETRY_DISABLED: "1", NO_COLOR: "1" },
	});
	return { code: run.exitCode, output: Bun.stripANSI(run.stdout.toString() + run.stderr.toString()) };
};
function pass(cwd: string, ...args: string[]) {
	const result = command(cwd, args);
	expect(result.code, `${args.join(" ")} in ${cwd}: ${result.output}`).toBe(0);
	return result.output;
}
const read = (dir: string, name: string) => readFileSync(join(dir, name), "utf8");
const put = (dir: string, name: string, value: string) => {
	mkdirSync(dirname(join(dir, name)), { recursive: true });
	writeFileSync(join(dir, name), value);
};
const json = (dir: string, path: string, value: unknown) => put(dir, path, JSON.stringify(value, null, "\t") + "\n");
const commit = (dir: string) => {
	pass(dir, "git", "add", "-A");
	pass(dir, "git", "-c", "user.email=test@example.org", "-c", "user.name=Dunst", "commit", "-qm", "fixture");
};
const publicRun = (dir: string, mode: string, extra: NodeJS.ProcessEnv = {}) =>
	command(dir, ["bun", "run", mode], extra);
const snapshot = (source: string, dir: string) => {
	for (const path of pass(source, "git", "ls-files", "-coz", "--exclude-standard").split("\0").filter(Boolean)) {
		if (!existsSync(join(source, path))) continue;
		mkdirSync(dirname(join(dir, path)), { recursive: true });
		copyFileSync(join(source, path), join(dir, path));
	}
};
type Language = "root" | "alchemy" | "typescript" | "python" | "rust";
function sample(dir: string, kind: Language) {
	mkdirSync(dir);
	pass(dir, "git", "init", "-qb", "main");
	if (kind === "root" || kind === "alchemy") {
		snapshot(kind === "root" ? root : join(root, "examples/alchemy"), dir);
		if (kind === "root") {
			const config = JSON.parse(read(dir, "tsconfig.json"));
			config.compilerOptions.paths = { "#shared": ["./outside.ts"] };
			json(dir, "tsconfig.json", config);
			put(dir, "pilot/reexport.ts", 'export type { Shared } from "#shared";\n');
			put(dir, "outside.ts", 'export type { Shared } from "./generated.ts";\n');
			put(dir, "generated.ts", "export type Shared = string;\n");
		}
	} else {
		const fixtures = join(root, "templates", "fixtures", kind);
		cpSync(join(fixtures, "sample"), dir, { recursive: true });
		pass(dir, "bun", join(root, "scripts/kit.ts"), kind, dir);
		const fills: Record<string, string> = JSON.parse(read(fixtures, "sample-fills.json"));
		for (const name of pass(dir, "git", "grep", "--untracked", "-l", "-E", "<fill-[a-z-]+>").trim().split("\n")) {
			const source = read(dir, name);
			put(
				dir,
				name,
				Object.entries(fills).reduce((text, [token, value]) => text.replaceAll(token, value), source),
			);
		}
		if (kind === "typescript") {
			const date = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
			put(
				dir,
				"oxlint.config.ts",
				read(dir, "oxlint.config.ts").replace(
					"const approvedExemptions: readonly Exemption[] = [];\n",
					read(fixtures, "sample-exemptions.txt").replaceAll("UNTIL", date),
				),
			);
		}
	}
	const prepare = kind === "root" ? "scripts/prepare.sh" : "tools/prepare.sh";
	pass(dir, "sh", prepare, "--offline");
	if (kind === "typescript")
		pass(
			dir,
			"node_modules/.bin/oxfmt",
			"package.json",
			"tsconfig.json",
			"oxlint.config.ts",
			"CODING_STANDARDS.md",
			"tools/bans.ts",
			"tools/registry.ts",
		);
	if (kind === "root") pass(dir, "node_modules/.bin/oxfmt", "tsconfig.json");
	commit(dir);
	return prepare;
}
function scratch(run: (dir: string, other: string) => void) {
	const home = mkdtempSync(join(tmpdir(), "dunst-workspace-"));
	try {
		run(join(home, "repo"), join(home, "linked"));
	} finally {
		rmSync(home, { recursive: true, force: true });
	}
}
const profile: Record<Language, { name: string; tool: string; path: string; bad: string }> = {
	root: {
		name: "typecheck",
		tool: "node_modules/.bin/tsc",
		path: "generated.ts",
		bad: "export type Shared = Missing;\n",
	},
	alchemy: {
		name: "typecheck",
		tool: "node_modules/.bin/tsc",
		path: "packages/domain/Shop.model.ts",
		bad: "export type Probe = Missing;\n",
	},
	typescript: { name: "format", tool: "node_modules/.bin/oxfmt", path: "src/features/health/route.ts", bad: "\n\n" },
	python: { name: "format", tool: ".venv/bin/ruff", path: "src/app/features/tally/_command.py", bad: "\n\n" },
	rust: { name: "format", tool: "rustfmt", path: "src/primitives/text.rs", bad: "\n\n" },
};
const prove = (kind: Language) =>
	scratch((dir, other) => {
		const prepare = sample(dir, kind);
		const { name, tool, path, bad } = profile[kind];
		const expectCache = (cwd: string, state: string, extra: NodeJS.ProcessEnv = {}) => {
			const result = publicRun(cwd, "gates", extra);
			expect(result.code, result.output).toBe(0);
			expect(result.output).toContain(name + ": cache " + state);
			expect(result.output.match(/: cache hit,/gu)?.length ?? 0).toBe(state === "hit" ? 1 : 0);
		};
		expectCache(dir, "miss");
		pass(dir, "git", "worktree", "add", "-q", "--detach", other);
		pass(other, "sh", prepare, "--offline");
		expectCache(other, "hit");
		put(other, "unrelated.txt", "operator notes\n");
		expectCache(other, "hit");
		expectCache(other, "miss", { DUNST_CACHE_EPOCH: "changed" });
		const initial = read(other, path);
		put(other, path, initial + bad);
		for (const mode of ["gates", "check:cold"]) {
			const failed = publicRun(other, mode);
			expect(failed.code, failed.output).not.toBe(0);
			expect(failed.output).toContain(name + ": cache " + (mode === "gates" ? "miss" : "bypass"));
			expect(failed.output).not.toMatch(/(?:native-test|test:scripts): cache/u);
			expect(failed.output).toContain(kind === "root" || kind === "alchemy" ? "Missing" : path);
		}
		put(other, path, initial);
		expectCache(other, "hit");
		const packageFile = JSON.parse(read(other, "package.json"));
		json(dirname(other), "dependency/package.json", { name: "dependency", version: "1.0.0" });
		packageFile.devDependencies.dependency = "file:../dependency";
		json(other, "package.json", packageFile);
		if (kind === "root" || kind === "typescript") pass(other, "node_modules/.bin/oxfmt", "package.json");
		const stale = publicRun(other, "gates");
		expect(stale.code).not.toBe(0);
		expect(stale.output).toContain("Bun dependencies");
		pass(other, "bun", "install", "--offline", "--ignore-scripts", "--backend=copyfile");
		pass(other, "sh", prepare, "--offline");
		expectCache(other, "miss");
		expectCache(dir, "hit");
		if (kind !== "rust") {
			const original = join(other, tool);
			renameSync(original, original + ".real");
			writeFileSync(
				original,
				'#!/bin/sh\nif [ "$1" = "--version" ]; then echo version-probe; else exec "$0.real" "$@"; fi\n',
				{ mode: 0o755 },
			);
			expectCache(other, "miss");
		} else {
			put(other, "rust-toolchain.toml", read(other, "rust-toolchain.toml").replace("1.99.1", "1.99.0"));
			const changed = publicRun(other, "gates");
			expect(changed.code).not.toBe(0);
			expect(changed.output).toContain("rust-toolchain.toml");
		}
	});
test(
	"public typecheck reuses across linked worktrees and rejects a transitive import outside the source roots",
	() => prove("root"),
	240_000,
);
if (process.env.DUNST_PROVE_CACHE === "1")
	for (const kind of ["alchemy", "typescript", "python", "rust"] as const)
		test(
			`${kind}: prove the admitted native check across worktrees, tools, dependencies and cold failure`,
			() => prove(kind),
			600_000,
		);

test("dev includes dependent packages and expands unknown changes; every public command verifies direct edges", () => {
	scratch((dir) => {
		const prepare = sample(dir, "root");
		const projects: Record<string, unknown> = {
			"//": {
				root: ".",
				tasks: {
					width: { phase: "gate", command: "sh scripts/width.sh size-limits.txt pilot scripts lab skills" },
				},
			},
		};
		const rootManifest = JSON.parse(read(dir, "package.json"));
		rootManifest.workspaces = ["packages/*"];
		json(dir, "package.json", rootManifest);
		for (const name of ["lib", "client", "consumer", "other"]) {
			const base = "packages/" + name;
			const uses = name === "client" ? ["lib"] : name === "consumer" ? ["client"] : [];
			const scripts = { lint: "test -s src/index.ts", "native-test": "bun test ./src" };
			projects[name] = {
				root: base,
				dependencies: uses,
				tasks: {
					lint: { phase: "gate", command: scripts.lint, after: uses.map((pkg) => pkg + "#lint") },
					"native-test": { phase: "test", command: scripts["native-test"], after: [name + "#lint"] },
				},
			};
			json(dir, base + "/package.json", {
				name,
				version: "1.0.0",
				scripts,
				dependencies: Object.fromEntries(uses.map((pkg) => [pkg, "workspace:*"])),
			});
			put(dir, base + "/src/index.ts", "export const value = 1;\n");
			put(
				dir,
				base + "/src/index.test.ts",
				'import {expect,test} from "bun:test";import {value} from "./index";test("' +
					name +
					' checked",()=>expect(value).toBeGreaterThan(0));\n',
			);
		}
		const config = JSON.parse(read(dir, "turbo.json"));
		config.tasks = {
			"//#width": { cache: false },
			lint: { cache: false, dependsOn: ["^lint"] },
			"native-test": { cache: false, dependsOn: ["lint"] },
		};
		json(dir, "turbo.json", config);
		const all = pass(dir, "git", "ls-files", "-coz", "--exclude-standard")
			.split("\0")
			.filter((path) => /(?:^|\/)(?:package\.json|pyproject\.toml|Cargo\.toml|turbo\.json)$/u.test(path));
		const contract = {
			projects,
			language: "root",
			tools: ["tsc"],
			manifests: all,
			required: ["pilot/pilot.test.ts"],
			coverage: [],
			prepare,
		};
		const write = () =>
			put(
				dir,
				"tools/workspace.mjs",
				'import {workspace} from "./verify-workspace.ts";await workspace(' + JSON.stringify(contract) + ");\n",
			);
		write();
		pass(dir, "bun", "install", "--offline", "--ignore-scripts");
		pass(dir, "sh", prepare, "--offline");
		commit(dir);
		const run = () => pass(dir, "bun", "run", "dev");
		put(dir, "packages/lib/src/index.ts", "export const value = 2;\n");
		const changed = run();
		for (const pkg of ["client", "consumer", "lib"]) expect(changed).toContain(pkg + " checked");
		expect(changed).not.toContain("other checked");
		put(dir, "config.json", "{}\n");
		expect(run()).toContain("other checked");
		const source = read(dir, "tools/workspace.mjs");
		put(dir, "tools/workspace.mjs", source.replace('"dependencies":["lib"]', '"dependencies":[]'));
		const drift = publicRun(dir, "gates");
		expect(drift.code).not.toBe(0);
		expect(drift.output).toContain("client: dependencies");
		write();
		put(dir, "packages/other/src/index.ts", "");
		const blocked = publicRun(dir, "check");
		expect(blocked.code).not.toBe(0);
		expect(blocked.output).not.toContain("other checked");
		expect(blocked.output).not.toContain("client checked");
		expect(blocked.output).not.toContain("consumer checked");
	});
}, 120_000);

test("public verification rejects missing work, policy drift, replaced scripts and narrowed discovery", () => {
	scratch((dir) => {
		sample(dir, "root");
		const reject = (path: string, text: string, reason: string) => {
			const previous = existsSync(join(dir, path)) ? read(dir, path) : undefined;
			put(dir, path, text);
			const result = publicRun(dir, "check");
			expect(result.code, result.output).not.toBe(0);
			expect(result.output).toContain(reason);
			expect(result.output).not.toContain("cache bypass");
			if (previous === undefined) rmSync(join(dir, path));
			else put(dir, path, previous);
		};
		const wide = join(dir, "pilot", "wide");
		for (let i = 0; i < 21; i++) mkdirSync(join(wide, String(i)), { recursive: true });
		const edit = join(dir, "pilot", "affected.ts");
		writeFileSync(edit, "export type Change = string;\n");
		const selected = publicRun(dir, "dev", { DUNST_BASE: "HEAD" });
		expect(selected.code).not.toBe(0);
		expect(selected.output).toContain("pilot/wide holds 21 entries");
		const planned = selected.output.split("\n").find((line) => line.startsWith("dev: "));
		expect(planned).toContain("//#test:pilot");
		expect(planned).toContain("//#test:lab");
		expect(planned).not.toContain("//#test:scripts");
		expect(selected.output).not.toMatch(/test:(?:pilot|lab): cache/u);
		rmSync(edit);
		rmSync(wide, { recursive: true });
		reject("unexpected/package.json", "{}", "Unexpected or missing manifest");
		reject("pilot/pilot.test.ts", "", "Missing or empty gate fixture");
		const config = JSON.parse(read(dir, "turbo.json"));
		const settings = (key: string, change: Record<string, unknown>) =>
			JSON.stringify({ ...config, tasks: { ...config.tasks, [key]: { ...config.tasks[key], ...change } } });
		reject("turbo.json", JSON.stringify({ ...config, cacheDir: ".turbo/cache" }), "cacheDir");
		reject("turbo.json", settings("width", { cache: true }), "cache policy");
		reject("turbo.json", settings("width", { cache: undefined }), "cache");
		reject("turbo.json", settings("typecheck", { inputs: ["pilot/**"] }), "cache inputs");
		reject("turbo.json", settings("typecheck", { outputs: ["out/**"] }), "outputs");
		reject("turbo.json", settings("typecheck", { env: [] }), "cache environment");
		reject("turbo.json", settings("test:scripts", { dependsOn: [] }), "prerequisites");
		reject("turbo.json", settings("test:scripts", { dependsOn: ["removed"] }), "removed");
		const manifest = JSON.parse(read(dir, "package.json"));
		manifest.scripts.width = "true";
		reject("package.json", JSON.stringify(manifest), "native command");
		reject(
			"tsconfig.json",
			read(dir, "tsconfig.json").replace("pilot/**/*.ts", "missing/**/*.ts"),
			"tsc --showConfig excluded files",
		);
		reject("bunfig.toml", '[test]\npathIgnorePatterns = ["**"]\n', "Review excluded tests");
	});
}, 120_000);
