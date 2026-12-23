import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { build } from "esbuild";

test("the browser bundles the API without the server, provider or agent", async () => {
	const bundle = await build({
		entryPoints: ["packages/web/Reserve.ts"],
		platform: "browser",
		bundle: true,
		write: false,
		metafile: true,
	});
	const inputs = Object.keys(bundle.metafile.inputs);
	assert(inputs.includes("packages/domain/Shop.api.ts"));
	assert.deepEqual(inputs.filter((path) => /packages\/server\/|@alchemy\.run\/(cloudflare|ai)\//.test(path)), []);
});

test("Tailwind finds the Kit button's theme and disabled state", () => {
	const css = execFileSync(process.execPath, ["node_modules/@tailwindcss/cli/dist/index.mjs", "-i", "packages/web/theme.css"], {
		encoding: "utf8",
		timeout: 30_000,
	});
	for (const selector of [".bg-action", ".text-on-action", "[data-disabled]"]) assert(css.includes(selector));
});
