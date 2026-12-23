import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

test("types reject session work at init and writes on a read-only client", () => {
	const { status, stdout } = spawnSync(
		process.execPath,
		["node_modules/typescript/bin/tsc", "--pretty", "false", "--project", "test/invalid"],
		{ encoding: "utf8" },
	);
	assert.notEqual(status, 0);
	assert.match(stdout, /Type 'RuntimeContext' is not assignable/);
	assert.match(stdout, /Property 'Reserve' does not exist/);
});
