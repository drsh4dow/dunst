import { workspace } from "./verify-workspace.ts";
const samples = [
	"examples/alchemy/package.json",
	"examples/alchemy/turbo.json",
	"templates/fixtures/typescript/sample/package.json",
	...["typescript", "python", "rust"].map((name) => `templates/${name}/turbo.json`),
	"templates/typescript/package.json",
	"templates/python/pyproject.toml",
	"templates/python/package.json",
	"templates/rust/package.json",
	"templates/rust/Cargo.toml",
	"templates/rust/xtask/Cargo.toml",
	"templates/rust/gates/fixtures/Cargo.toml",
	...["bans", "boundaries", "format", "tests", "types"].map(
		(fixture) => `templates/rust/gates/fixtures/${fixture}/Cargo.toml`,
	),
];

const gates = {
	expiry: "sh scripts/expiry.sh size-limits.txt",
	"file-size": "sh scripts/file-size.sh size-limits.txt",
	width: "sh scripts/width.sh size-limits.txt pilot scripts lab skills",
	markdown: "sh scripts/markdown.sh markdown-paths.txt",
	"fmt:check": "oxfmt --check",
	lint: "sh scripts/discovery.sh oxlint pilot lab oxlint.config.ts",
	typecheck: "tsc --noEmit",
};
const after = Object.keys(gates).map((name) => "//#" + name);
const tasks = Object.fromEntries(Object.entries(gates).map(([id, command]) => [id, { command, phase: "gate" }]));
tasks.typecheck.cache = {
	inputs: ["$TURBO_DEFAULT$", "!**/*.txt"],
	outputs: [],
	env: ["DUNST_CACHE_EPOCH", "DUNST_TOOLCHAIN"],
};
for (const [suite, roots] of Object.entries({
	scripts: ["scripts", "skills"],
	pilot: ["pilot", "scripts"],
	lab: ["lab", "pilot", "scripts"],
})) {
	tasks["test:" + suite] = { phase: "test", command: "sh tools/test.sh ./" + suite, after, roots };
}
tasks["test:kits"] = { phase: "separate", command: "sh tools/test.sh ./templates", after };
await workspace({
	prepare: "scripts/prepare.sh",
	tools: ["tsc"],
	required: [
		"scripts/workspace.test.ts",
		"scripts/gates/file-size.test.ts",
		"pilot/pilot.test.ts",
		"lab/protocol.test.ts",
		"tools/test.sh",
	],
	coverage: [
		/^scripts\/.+\.test\.ts$/u,
		/^lab\/.+\.test\.ts$/u,
		/^pilot\/.+\.test\.ts$/u,
		/^templates\/.+\.test\.ts$/u,
	],
	language: "root",
	manifests: ["package.json", "turbo.json", ...samples, ...samples.map((path) => "skills/dunstify/framework/" + path)],
	projects: { "//": { root: ".", tasks } },
});
