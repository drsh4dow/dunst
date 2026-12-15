import { expect, test } from "bun:test";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { verify } from "../tools/verify-workspace.ts";

const root = resolve(import.meta.dir, "..");
const app = { root: ".", targets: { gates: { command: "sh width.sh limits src" }, check: { command: "touch tested", after: ["gates"] } } };
const contract = { name: "shop", manifests: ["package.json", "nx.json"], projects: { shop: app } };

const scratch = (probe: (dir: string, run: (args: string[]) => { code: number; output: string }) => void) => {
	const dir = mkdtempSync(join(tmpdir(), "nx-probe-"));
	try {
		const run = (args: string[]) => {
			const result = Bun.spawnSync(args, { cwd: dir, env: { PATH: process.env.PATH, HOME: dir, NX_DAEMON: "false", NX_NO_CLOUD: "true" } });
			return { code: result.exitCode, output: result.stdout.toString() + result.stderr.toString() };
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
		rmSync(dir, { recursive: true, force: true });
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

test("verify resolved tasks, not just the names Nx selected", () => {
	scratch((_, run) => {
		const result = run(["node_modules/.bin/nx", "graph", "--print"]);
		expect(result.code).toBe(0);
		const probe = JSON.parse(result.output);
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
