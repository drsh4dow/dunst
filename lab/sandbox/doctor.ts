import { strict as assert } from "node:assert";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanupTree } from "../../pilot/integrity.ts";
import { boxed, probe } from "./index.ts";
import { corpus } from "../trial.ts";

const root = mkdtempSync(join(tmpdir(), "isolation-"));
try {
	const repo = join(root, "source");
	mkdirSync(join(repo, "src"), { recursive: true });
	const decoy = join(root, "private");
	writeFileSync(decoy, "not in the candidate workspace");
	const file = join(repo, "src", "app.py");
	writeFileSync(
		file,
		`from pathlib import Path
import socket, os
assert not Path(${JSON.stringify(decoy)}).exists()
assert not Path('/run').exists()
assert 'PI_SESSION_FILE' not in os.environ
assert {name for _, name in socket.if_nameindex()} <= {'lo'}
print('isolated')
`,
	);
	const check = boxed(repo, ["sh", "-ec", "python3 src/app.py; echo edit > src/app.py"], 10000);
	assert.equal(check.code, 0, check.err);
	assert.equal(check.out, "isolated\n");
	assert.match(readFileSync(file, "utf8"), /^from pathlib/);
	assert.equal(probe(repo, "python", { args: [], out: "isolated\n", code: 0 }), null);
	for (const program of [
		'import os;os.mkdir("x",0)',
		'import os;os.symlink("/work/src/app.py","x")',
		'import os;open("x","w").close();os.chmod("x",0)',
	]) {
		writeFileSync(file, program);
		assert.equal(probe(repo, "python", { args: [], out: "", code: 0, after: { x: "" } })?.state, false);
	}
	for (const language of ["rust", "typescript"] as const) {
		for (const layout of ["conventional", "dunst"]) {
			const dir = join(import.meta.dir, "../corpus", language, layout);
			assert.equal(probe(dir, language, corpus[language].tasks[0]!.regressions[0]!), null);
		}
	}
	console.log("isolated workspace, negative filesystem probes and three language runtimes passed");
} finally {
	cleanupTree(root);
}
