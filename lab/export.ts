import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { analyze, architecture, describe, type Row } from "./analysis/index.ts";
import { evolution, type Step } from "./evolution/index.ts";
import { journal } from "./journal.ts";
import { assignments, minimumEffect, studies, taskFor, type Study } from "./protocol.ts";
import { row } from "./run.ts";
import type { trial } from "./trial.ts";

type Result = ReturnType<typeof trial>;
async function exportStudy(out: string, heldout?: string) {
	const raw = readFileSync(join(out, "protocol.json"), "utf8");
	const protocol = JSON.parse(raw);
	const study: Study = protocol.study;
	const runs = assignments(study);
	if (!isDeepStrictEqual(runs, protocol.runs)) throw Error("assignment schedule differs from the manifest");
	const read = journal(out, protocol);
	const roadmaps = new Map<string, Step[]>();
	const rows = [];
	const saved = JSON.parse(readFileSync(join(out, "rows.json"), "utf8"));
	if (saved.length !== runs.length) throw Error("incomplete summary");
	for (const run of runs) {
		const result = read<Result | null>(run.id);
		const task = await taskFor(run, heldout);
		const summary = row(run, task, result);
		if (!isDeepStrictEqual(summary, saved[rows.length])) throw Error(`summary mismatch ${run.id}`);
		rows.push({ ...summary, sha: readFileSync(join(out, run.id, "sha256"), "utf8") });
		if ((study !== "evolution" && study !== "replication") || !result) continue;
		const steps = roadmaps.get(run.variant) ?? [];
		const prior = steps.filter((s) => s.success && !(task.id === "retire-show" && s.task === "show"));
		let probeCount = task.checks.length + task.regressions.length;
		for (const p of prior) probeCount += (await taskFor({ ...run, task: p.task })).checks.length;
		steps.push({
			...result,
			task: task.id,
			probeCount,
			input: summary.input,
			output: summary.output,
			cost: summary.cost,
		});
		roadmaps.set(run.variant, steps);
	}

	return {
		rows,
		roadmaps: rows.some((r) => r.failure === "incomplete")
			? null
			: Object.fromEntries(Array.from(roadmaps, ([variant, steps]) => [variant, evolution(steps)])),
	};
}

export function report(study: Study, rows: Row[]) {
	const expected = assignments(study);
	if (
		rows.length !== expected.length ||
		expected.some((run, i) => {
			const actual = rows[i]!;
			return (
				run.id !== actual.id ||
				run.pair !== actual.pair ||
				run.task !== actual.task ||
				run.model.id !== actual.model ||
				run.variant !== actual.variant ||
				run.language !== actual.language ||
				run.arm !== actual.arm
			);
		})
	)
		throw Error("rows do not match frozen assignment order");
	if (study === "policy") return analyze(rows, minimumEffect);
	return study === "architecture" ? architecture(rows) : describe(rows);
}

if (import.meta.main) {
	const [mode, path, heldout] = process.argv.slice(2);
	if (!path || !["rows", "roadmaps", "analyze"].includes(mode!))
		throw Error("usage: bun lab/export.ts rows|roadmaps OUT [SEALED_MODULE] or analyze ROWS.jsonl STUDY");
	if (mode === "analyze") {
		const rows: Row[] = readFileSync(path, "utf8")
			.trim()
			.split("\n")
			.map((line) => JSON.parse(line));
		if (!heldout || !Object.hasOwn(studies, heldout)) throw Error("name the study to analyze");
		console.log(JSON.stringify(report(heldout as Study, rows), null, 2));
	} else {
		const result = await exportStudy(path, heldout);
		if (mode === "rows") for (const r of result.rows) console.log(JSON.stringify(r));
		else console.log(JSON.stringify(result.roadmaps, null, 2));
	}
}
