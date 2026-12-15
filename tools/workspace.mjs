import { equal } from "node:assert/strict";
import manifest from "../package.json" with { type: "json" };
import { workspace } from "./verify-workspace.ts";

const samples = [
	"examples/alchemy/package.json",
	"examples/alchemy/nx.json",
	"templates/fixtures/typescript/sample/package.json",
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
	expiry: { script: "sh scripts/expiry.sh size-limits.txt" },
	"file-size": { script: "sh scripts/file-size.sh size-limits.txt" },
	width: { script: "sh scripts/width.sh size-limits.txt pilot scripts lab skills" },
	markdown: { script: "sh scripts/markdown.sh markdown-paths.txt" },
	"fmt:check": { script: "oxfmt --check" },
	lint: { script: "oxlint pilot lab oxlint.config.ts" },
	typecheck: { script: "tsc --noEmit" },
};
const test = (suite) => ({ script: `sh tools/test.sh ./${suite}`, after: ["gates"] });

const targets = {
	...gates,
	gates: { after: Object.keys(gates) },
	"test:scripts": test("scripts"),
	"test:pilot": test("pilot"),
	"test:lab": test("lab"),
	"test:kits": test("templates"),
	check: { after: ["test:scripts", "test:pilot", "test:lab"] },
};

for (const [name, { script }] of Object.entries(targets)) {
	if (script) equal(manifest.scripts[name], script, `dunst:${name}: package.json script`);
}

await workspace({
	name: "dunst",
	manifests: [
		"package.json",
		"nx.json",
		"skills/dunstify/framework/nx.json",
		...samples,
		...samples.map((path) => `skills/dunstify/framework/${path}`),
	],
	projects: {
		dunst: {
			root: ".",
			separate: ["test:kits"],
			targets,
		},
	},
});
