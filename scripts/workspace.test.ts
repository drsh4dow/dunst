import { expect, test } from "bun:test";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { verify } from "../tools/verify-workspace.ts";

const root = resolve(import.meta.dir, "..");
const app = { root: ".", targets: { gates: { command: "sh width.sh limits src" }, check: { command: "touch tested", after: ["gates"] } } };
const contract = { name: "shop", manifests: ["package.json", "nx.json"], projects: { shop: app } };

type Run = (args: string[], cwd?: string) => { code: number; output: string; stdout: string };

const scratch = (probe: (dir: string, run: Run) => void, base = tmpdir()) => {
	const home = mkdtempSync(join(base, ".nx-probe-"));
	try {
		const dir = join(home, "repo");
		mkdirSync(dir);
		const run = (args: string[], cwd = dir) => {
			const result = Bun.spawnSync(args, { cwd, env: { PATH: process.env.PATH, HOME: home, NX_DAEMON: "false", NX_NO_CLOUD: "true" } });
			const stdout = result.stdout.toString();
			return { code: result.exitCode, stdout, output: stdout + result.stderr.toString() };
		};
		expect(run(["git", "init", "-q"]).code).toBe(0);
		symlinkSync(join(root, "node_modules"), join(dir, "node_modules"));
		cpSync(join(root, "nx.json"), join(dir, "nx.json"));
		cpSync(join(root, "scripts/width.sh"), join(dir, "width.sh"));
		cpSync(join(root, "tools/verify-workspace.ts"), join(dir, "verify-workspace.ts"));
		writeFileSync(join(dir, "workspace.mjs"), `import { workspace } from './verify-workspace.ts'; await workspace(${JSON.stringify(contract)});`);
		writeFileSync(join(dir, ".gitignore"), ".nx/\nnode_modules\n");
		writeFileSync(join(dir, "limits"), "");
		writeFileSync(join(dir, "package.json"), JSON.stringify({name: "shop", nx: {targets: {gates: {command: app.targets.gates.command}, check: {command: app.targets.check.command, dependsOn: ["gates"]}}}}));
		probe(dir, run);
	} finally {
		rmSync(home, { recursive: true, force: true });
	}
};

test("Nx metadata cannot disguise a replaced native command", () => {
	scratch((dir, run) => {
		const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
		manifest.nx.targets.width = { metadata: { scriptContent: manifest.scripts.width } };
		manifest.scripts.width = "true";
		writeFileSync(join(dir, "package.json"), JSON.stringify(manifest));
		cpSync(join(root, "tools"), join(dir, "tools"), { recursive: true });
		expect(run(["node", "tools/workspace.mjs", "check"])).toMatchObject({
			code: 1, output: expect.stringContaining("dunst:width: package.json script"),
		});
	});
});

test("the public check verifies an independent inventory and never runs tests after a failed gate", () => {
	scratch((dir, run) => {
		const check = () => run(["node", "workspace.mjs", "check"]);
		for (let i = 0; i < 20; i++) mkdirSync(join(dir, `src/${i}`), { recursive: true });
		expect(check()).toMatchObject({ code: 0 });
		rmSync(join(dir, "tested"));
		mkdirSync(join(dir, "src/new"));
		expect(check()).toMatchObject({ code: 1, output: expect.stringContaining("src holds 21 entries") });
		expect(existsSync(join(dir, "tested"))).toBe(false);
		writeFileSync(join(dir, "src/pyproject.toml"), "");
		expect(check()).toMatchObject({ code: 1, output: expect.stringContaining("src/pyproject.toml") });
	});
}, 30000);

test("workspace check includes a second project and rejects missing work before dispatch", () => {
	scratch((dir, run) => {
		const second = { root: "worker", targets: { gates: { command: "echo checked-worker" }, check: { command: "exit 1", after: ["gates"] } } };
		const multiple = { ...contract, manifests: [...contract.manifests, "worker/project.json"], projects: { shop: app, worker: second } };
		mkdirSync(join(dir, "src"));
		mkdirSync(join(dir, "worker"));
		writeFileSync(join(dir, "workspace.mjs"), `import { workspace } from './verify-workspace.ts'; await workspace(${JSON.stringify(multiple)});`);
		const call = () => run(["node", "workspace.mjs", "check"]);
		const config = join(dir, "worker/project.json");
		writeFileSync(config, JSON.stringify({ name: "worker", targets: { gates: second.targets.gates } }));
		expect(call()).toMatchObject({ code: 1, output: expect.stringContaining("worker:check is missing") });
		expect(existsSync(join(dir, "tested"))).toBe(false);
		writeFileSync(config, JSON.stringify({ name: "worker", targets: { gates: second.targets.gates, check: { command: "exit 1", dependsOn: ["gates"] } } }));
		expect(call()).toMatchObject({ code: 1, output: expect.stringContaining("checked-worker") });
	});
}, 30000);

test("a reviewed native task restores outputs across Git worktrees and invalidates on source changes", () => {
	scratch((dir, run) => {
		const cache = { inputs: ["{projectRoot}/source"], outputs: ["{projectRoot}/compiled"] };
		const build = { command: "cp source compiled", cache };
		const shop = { ...app, targets: { ...app.targets, build, gates: { ...app.targets.gates, after: ["build"] } } };
		const reviewed = { ...contract, projects: { shop } };
		const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
		pkg.nx.targets.gates.dependsOn = ["build"];
		pkg.nx.targets.build = { command: build.command, cache: true, ...cache };
		writeFileSync(join(dir, "package.json"), JSON.stringify(pkg));
		writeFileSync(join(dir, "workspace.mjs"), `import { workspace } from './verify-workspace.ts'; await workspace(${JSON.stringify(reviewed)});`);
		mkdirSync(join(dir, "src"));
		writeFileSync(join(dir, "source"), "original");
		expect(run(["git", "add", "."]).code).toBe(0);
		expect(run(["git", "-c", "user.name=Test", "-c", "user.email=test@example.org", "commit", "-qm", "fixture"]).code).toBe(0);
		const check = (cwd: string) => run(["node", "workspace.mjs", "check"], cwd);
		expect(check(dir)).toMatchObject({ code: 0 });

		const linked = join(dir, "..", "linked");
		expect(run(["git", "worktree", "add", "--detach", linked]).code).toBe(0);
		symlinkSync(join(root, "node_modules"), join(linked, "node_modules"));
		mkdirSync(join(linked, "src"));
		writeFileSync(join(linked, "unrelated"), "change");
		expect(check(linked)).toMatchObject({ code: 0, output: expect.stringContaining("local cache") });
		expect(readFileSync(join(linked, "compiled"), "utf8")).toBe("original");
		expect(existsSync(join(linked, "tested"))).toBe(true);
		writeFileSync(join(linked, "source"), "changed");
		expect(check(linked)).toMatchObject({ code: 0 });
		expect(readFileSync(join(linked, "compiled"), "utf8")).toBe("changed");

		const { graph } = JSON.parse(run(["node_modules/.bin/nx", "graph", "--print"]).stdout);
		const targets = graph.nodes.shop.data.targets;
		const validate = () => verify({ files: contract.manifests, graph }, reviewed);
		validate();
		targets.build.inputs = [];
		expect(validate).toThrow("shop:build: cache inputs");
		targets.build.inputs = cache.inputs;
		targets.build.outputs = [];
		expect(validate).toThrow("shop:build: cache outputs");
		targets.build.outputs = cache.outputs;
		targets.build.cache = false;
		expect(validate).toThrow("shop:build: expected caching");
		targets.build.cache = true;
		for (const id of ["gates", "check"] as const) {
			const invalid = structuredClone(reviewed);
			Object.assign(invalid.projects.shop.targets[id], { cache });
			Object.assign(targets[id], { cache: true, ...cache });
			expect(() => verify({ files: contract.manifests, graph }, invalid)).toThrow(`shop:${id}: must run uncached`);
			delete targets[id].cache;
		}
	}, homedir());
}, 30000);

test("verify resolved tasks, not just the names Nx selected", () => {
	scratch((_, run) => {
		const result = run(["node_modules/.bin/nx", "graph", "--print"]);
		expect(result.code).toBe(0);
		const probe = JSON.parse(result.stdout);
		const validate = () => verify({files: contract.manifests, graph: probe.graph}, contract);
		validate();
		const { nodes, dependencies } = probe.graph;
		const { targets } = nodes.shop.data;
		dependencies.shop.push({ target: "unknown" });
		expect(validate).toThrow("dependencies");
		dependencies.shop.pop();
		const renamed = structuredClone(contract);
		renamed.projects.shop.targets.check.after = ["removed"];
		targets.check.dependsOn = ["removed"];
		expect(() => verify({ files: contract.manifests, graph: probe.graph }, renamed)).toThrow("unknown prerequisite removed");
		targets.check.dependsOn = [];
		expect(validate).toThrow("shop:check: prerequisites");
		targets.check.dependsOn = ["gates"];
		targets.gates.continuous = true;
		expect(validate).toThrow("must finish");
		delete targets.gates.continuous;
		targets.gates.cache = true;
		expect(validate).toThrow("must run uncached");
		targets.gates.cache = false;
		targets.gates.options.command = "true";
		expect(validate).toThrow("shop:gates: command");
		delete targets.gates;
		expect(validate).toThrow("shop:gates is missing");
		delete nodes.shop;
		expect(validate).toThrow("Nx project coverage");
	});
}, 30000);
