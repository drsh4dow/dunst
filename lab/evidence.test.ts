import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Row } from "./analysis/index.ts";
import { report } from "./export.ts";
import { digest, seal, type Study } from "./protocol.ts";

function rows(study: Study): Row[] {
	return readFileSync(join(import.meta.dir, "evidence", `${study}.jsonl`), "utf8")
		.trim()
		.split("\n")
		.map((line) => JSON.parse(line));
}

test("all frozen assignments are accounted for before inference", () => {
	const data = rows("policy");
	const outcome = report("policy", data);
	expect(outcome).toMatchObject({
		decision: "reject",
		paired: { success: { wins: 4, losses: 0, ties: 16 }, common: { ties: 20 }, regressions: ["stock-dock-1-0"] },
	});
	expect(() => report("policy", data.slice(2))).toThrow("assignment order");
	expect(() => report("policy", data.toReversed())).toThrow("assignment order");
	expect(digest(readFileSync(join(import.meta.dir, "corpus/withheld/index.ts")))).toBe(seal);
});

test("only the common product endpoint can compare architectures; roadmaps are descriptive", () => {
	const contrast = report("architecture", rows("architecture"));
	expect(contrast).not.toHaveProperty("decision");
	expect(contrast).toMatchObject({ common: { wins: 0, losses: 0, ties: 12 } });
	for (const study of ["evolution", "replication"] as const) {
		const summary = report(study, rows(study));
		expect(summary).not.toHaveProperty("paired");
		expect(summary).not.toHaveProperty("decision");
	}
});
