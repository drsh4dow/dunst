import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const script = join(import.meta.dir, "..", "discovery.sh");
const report = { diagnostics: [], number_of_files: 17, number_of_rules: 652 };
const clean = { status: 0, stdout: JSON.stringify(report), stderr: "" };
const canceled = { ...clean, stderr: "context canceled\n" };
const violation = { ...clean, status: 1, stdout: JSON.stringify({ ...report, diagnostics: [{ code: "no-debugger" }] }) };

function lint(first: typeof clean, second = clean, json = false) {
	const cwd = mkdtempSync(join(tmpdir(), "oxlint-"));
	try {
		writeFileSync(join(cwd, "oxlint"), `#!/bin/sh
if [ -e calls ]; then attempt=2; else attempt=1; fi
echo "$*" >>calls
cat "$attempt.out"
cat "$attempt.err" >&2
exit "$(cat "$attempt.status")"
`, { mode: 0o755 });
		for (const [index, result] of [first, second].entries()) {
			writeFileSync(join(cwd, `${index + 1}.out`), result.stdout);
			writeFileSync(join(cwd, `${index + 1}.err`), result.stderr);
			writeFileSync(join(cwd, `${index + 1}.status`), String(result.status));
		}
		const args = [script, "oxlint", ...(json ? ["--format=json"] : []), "-c", "effect.config.ts", "src"];
		const env = { ...process.env, PATH: `${cwd}:${process.env.PATH}` };
		const { status, stdout, stderr } = spawnSync("sh", args, { cwd, env, encoding: "utf8" });
		const calls = readFileSync(join(cwd, "calls"), "utf8").trim().split("\n");
		return { status, stdout, stderr, calls };
	} finally {
		rmSync(cwd, { recursive: true, force: true });
	}
}

test("Oxlint repeats the full check once after a zero-exit cancellation", () => {
	const args = "--format=json -c effect.config.ts src";
	expect(lint(canceled)).toEqual({ status: 0, stdout: "Oxlint checked 17 files\n", stderr: "", calls: [args, args] });
	expect(lint(canceled, clean, true)).toEqual({ ...clean, calls: [args, args] });
	expect(lint(violation, clean, true)).toEqual({ ...violation, calls: [args] });
});

test("Oxlint rejects persistent cancellation, lost coverage and violations on the retry", () => {
	const persistent = lint(canceled, canceled);
	expect(persistent.status).toBe(1);
	expect(persistent.stderr).toContain("context canceled");
	expect(persistent.calls).toHaveLength(2);
	for (const second of [violation, { ...clean, stdout: JSON.stringify({ ...report, number_of_files: 1 }) }]) {
		expect(lint(canceled, second).status).toBe(1);
	}
});

test("Oxlint never retries unrelated errors, nonzero exits, diagnostics or incomplete reports", () => {
	for (const first of [
		{ ...canceled, stderr: "context canceled\nother error\n" },
		{ ...canceled, status: 1 },
		{ ...canceled, stdout: violation.stdout },
		{ ...canceled, stdout: "" },
		{ ...canceled, stdout: "{" },
		{ ...canceled, stdout: JSON.stringify({ ...report, number_of_files: 0 }) },
	]) {
		const result = lint(first);
		expect(result.status).toBe(1);
		expect(result.stderr).toContain(first.stderr);
		expect(result.calls).toHaveLength(1);
	}
});
