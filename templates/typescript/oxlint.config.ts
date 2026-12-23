import { effect, exemptions, owners } from "./ownership.ts";
import ceiling from "./ceiling.json" with { type: "json" };
import { defineConfig } from "oxlint";
import type { Owner } from "./ownership.ts";

const imports: Readonly<Record<Owner, ReadonlyArray<string>>> = {
	config: [],
	fetch: [],
	server: ["node:http", "http", "node:https", "https", "node:http2", "http2", "@hono/node-server"],
	store: ["node:sqlite", "node:fs", "node:fs/promises", "fs", "fs/promises", "bun:sqlite"],
};

const members: Readonly<Record<Owner, ReadonlyArray<readonly [string, string]>>> = {
	config: [
		["process", "env"],
		["Bun", "env"],
	],
	fetch: [["globalThis", "fetch"]],
	server: [["Bun", "serve"]],
	store: ["file", "write", "SQL", "sql"].map((name) => ["Bun", name] as const),
};

const modules: Readonly<Record<string, string>> = { Bun: "bun", process: "node:process" };

const all: ReadonlyArray<Owner> = ["config", "fetch", "server", "store"];

const restrict = (
	files: string,
	exempt: ReadonlyArray<Owner>,
	offs: ReadonlyArray<string> = [],
) => {
	const banned = all.filter((owner) => !exempt.includes(owner));
	const message = (owner: Owner) =>
		`Call ${owners[owner].use} from src/client/${owners[owner].client}/index.ts.`;
	const paths = banned.flatMap((owner) => [
		...imports[owner].map((name) => ({ message: message(owner), name })),
		...members[owner].flatMap(([object, name]) =>
			modules[object]
				? [{ importNames: [name], message: message(owner), name: modules[object] }]
				: [],
		),
	]);
	const properties = banned.flatMap((owner) =>
		members[owner].map(([object, property]) => ({ message: message(owner), object, property })),
	);

	return {
		files: [files],
		rules: {
			"no-restricted-globals": exempt.includes("fetch")
				? "off"
				: ["error", { message: message("fetch"), name: "fetch" }],
			"no-restricted-imports": ["error", { paths }],
			"no-restricted-properties": ["error", ...properties],
			"node/no-process-env": exempt.includes("config") ? "off" : "error",
			...Object.fromEntries(offs.map((rule) => [rule, "off"])),
		},
	};
};

export default defineConfig({
	...ceiling,
	ignorePatterns: ["tools/**", "/*.ts"],
	jsPlugins: [
		...ceiling.jsPlugins,
		...(effect
			? [{ name: "anti-slop-effect", specifier: "./tools/oxlint/anti-slop/effect/index.ts" }]
			: []),
	],
	overrides: [
		...ceiling.overrides,
		restrict("src/**", []),
		...all.map((owner) => restrict(`src/client/${owners[owner].client}/**`, [owner])),
		...exemptions.map(({ file, offs, owners: exempt }) => restrict(file, exempt, offs)),
	],
	rules: {
		...ceiling.rules,
		// Collision: Separate type imports satisfy typescript/consistent-type-imports and import/consistent-type-specifier-style.
		"eslint/no-duplicate-imports": ["error", { allowSeparateTypeImports: true }],
		// Collision: import/no-default-export requires named exports.
		"import/no-named-export": "off",
		// Collision: import/no-default-export also applies to single exports.
		"import/prefer-default-export": "off",
		// Collision: unicorn/prefer-top-level-await rejects async wrappers.
		"node/no-top-level-await": "off",
		// Collision: typescript/promise-function-async requires async and promise/prefer-await-to-then requires await.
		"oxc/no-async-await": "off",
		...(effect
			? {
					"anti-slop-effect/no-manual-effect-error-tag": "error",
					"anti-slop-effect/no-manual-tag-comparison": "error",
					"anti-slop-effect/no-manual-tagged-construction": "error",
					"anti-slop-effect/no-service-constructor-imports": "error",
				}
			: {}),
	},
});
