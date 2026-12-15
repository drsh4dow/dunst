import { test, expect } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assignments, taskFor } from "./protocol.ts";
import { journal } from "./journal.ts";
import { apply } from "./contributor/index.ts";

test("an interrupted study replays finished outcomes, not paid attempts", () => {
	const root = mkdtempSync(join(tmpdir(), "results-"));
	try {
		const create = () => journal(root, { version: 1 });
		let calls = 0;
		const execute = () => ++calls;
		expect(create()("a", execute)).toBe(1);
		const resume = create();
		expect(resume("a", execute)).toBe(1);
		expect(resume("b", execute)).toBe(2);
		expect(() => journal(root, { version: 2 })).toThrow("incompatible");
		expect(() => create()("b", execute)).toThrow("invalid record");
		expect(() =>
			resume("c", () => {
				throw Error("lost");
			}),
		).toThrow("lost");
		expect(() => resume("c", execute)).toThrow("ambiguous");
		expect(resume("c", execute, () => null)).toBeNull();
		const replay = create();
		expect(replay("a")).toBe(1);
		expect(replay("b")).toBe(2);
		expect(replay("c", execute)).toBeNull();
		writeFileSync(join(root, "a/result.json"), "{}");
		expect(() => create()("a", execute)).toThrow("invalid record");
		expect(calls).toBe(2);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("a lost receipt cannot silently bill a second request", () => {
	const root = mkdtempSync(join(tmpdir(), "lost-"));
	try {
		const manifest = { runs: [{ id: "a" }, { id: "b" }] };
		const once = journal(root, manifest);
		once("a", () => 1);
		once("b", () => 2);
		rmSync(join(root, "a"), { recursive: true });
		expect(() => journal(root, manifest)).toThrow("missing earlier receipt");
		rmSync(join(root, "b"), { recursive: true });
		rmSync(join(root, "b.claim"));
		expect(() => journal(root, manifest)("a", () => 3)).toThrow("ambiguous");
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("the development summary protects the last paid attempt before unsealing", () => {
	const root = mkdtempSync(join(tmpdir(), "unseal-"));
	try {
		const runs = assignments("policy");
		const development = runs.filter((run) => run.task !== "sealed");
		const once = journal(root, { runs });
		for (const run of development) once(run.id, () => run.id);
		writeFileSync(join(root, "development.json"), JSON.stringify(development));
		expect(() => journal(root, { runs })).not.toThrow();
		const last = development.at(-1)!.id;
		rmSync(join(root, last), { recursive: true });
		rmSync(join(root, `${last}.claim`));
		expect(() => journal(root, { runs })).toThrow("missing development receipt");
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("counterbalance a complete fixed assignment list; keep validation sealed", async () => {
	for (const study of ["architecture", "policy", "evolution", "replication"] as const) {
		const runs = assignments(study);
		expect(new Set(runs.map((r) => r.id)).size).toBe(runs.length);
		const pairs = Array.from(Map.groupBy(runs, (r) => r.pair).values());
		expect(pairs.filter(([first]) => first!.arm === "control").length).toBe(pairs.length / 2);
		for (const pair of pairs) {
			expect(pair.map((r) => r.arm).toSorted()).toEqual(["control", "treatment"]);
			for (const run of pair) {
				if (run.task === "sealed")
					await expect(taskFor(run, import.meta.path)).rejects.toThrow("wrong held-out revision");
				else expect((await taskFor(run)).id).toBe(run.task);
			}
		}
	}
});

test("one fenced file map can carry prose, two are ambiguous", () => {
	const block = '```json\n{"src/x.py":"x=2"}\n```';
	expect(apply({}, "python", `Plan\n${block}\nDone`)).toEqual({ "src/x.py": "x=2" });
	expect(() => apply({}, "python", `${block}\n${block}`)).toThrow();
});
