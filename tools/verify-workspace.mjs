import { deepStrictEqual, equal, ok } from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";

const manifest = /(^|\/)(package\.json|Cargo\.toml|pyproject\.toml|project\.json|nx\.json)$/u;

export function verify({ files, graph }, { manifests, projects }) {
	deepStrictEqual(
		files.filter((file) => manifest.test(file)).sort(),
		[...manifests].sort(),
		"Unexpected or missing manifest. Account for each project, fixture and nested workspace.",
	);
	deepStrictEqual(Object.keys(graph.nodes).sort(), Object.keys(projects).sort(), "Nx project coverage");
	for (const [name, { root, targets, dependencies = [] }] of Object.entries(projects)) {
		const project = graph.nodes[name].data;
		equal(project.root, root, `${name}: wrong project root`);
		deepStrictEqual(
			graph.dependencies[name].map((edge) => edge.target).sort(),
			[...dependencies].sort(),
			`${name}: dependencies`,
		);
		for (const [id, { command, script, after = [] }] of Object.entries(targets)) {
			const tag = `${name}:${id}`;
			const target = project.targets[id];
			ok(target, `${tag} is missing`);
			for (const dependency of after)
				ok(Object.hasOwn(targets, dependency), `${tag}: unknown prerequisite ${dependency}`);
			deepStrictEqual(target.dependsOn ?? [], after, `${tag}: prerequisites`);
			equal(target.cache ?? false, false, `${tag}: must run uncached`);
			deepStrictEqual(target.configurations ?? {}, {}, `${tag}: unexpected overrides`);
			if (script) {
				equal(target.executor, "nx:run-script", tag);
				deepStrictEqual(target.options, { script: id }, tag);
				equal(target.metadata.scriptContent, script, `${tag}: native command`);
			} else {
				equal(target.executor, command ? "nx:run-commands" : "nx:noop", tag);
				deepStrictEqual(target.options, command ? { command } : {}, `${tag}: command`);
			}
		}
	}
}

export function workspace(contract) {
	const [, , task, ...args] = process.argv;
	const { name, projects } = contract;
	ok(!args.length && (task === undefined || Object.hasOwn(projects[name].targets, task)), "Unknown workspace target");
	const nx = createRequire(import.meta.url).resolve("nx");
	const env = { ...process.env, NX_DAEMON: "false", NX_INTERACTIVE: "false", NX_NO_CLOUD: "true" };
	const files = execFileSync("git", ["ls-files", "-coz", "--exclude-standard"], {
		encoding: "utf8",
		maxBuffer: 16777216,
	})
		.split("\0")
		.filter((file) => manifest.test(file) && existsSync(file));
	const { graph } = JSON.parse(
		execFileSync(process.execPath, [nx, "graph", "--print"], { env, encoding: "utf8", maxBuffer: 16777216 }),
	);
	verify({ files, graph }, contract);
	if (task) {
		const result = spawnSync(process.execPath, [nx, "run", `${name}:${task}`, "--outputStyle=static"], {
			env,
			stdio: "inherit",
		});
		if (result.error) throw result.error;
		process.exitCode = result.status ?? 1;
	}
}
