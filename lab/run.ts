import { existsSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Usage } from "./contributor/index.ts";
import { preflight } from "./sandbox/index.ts";
import { analyze, architecture, describe, type Row } from "./analysis/index.ts";
import { journal } from "./journal.ts";
import { adapter, freeze, studies, taskFor, type Assignment, type Study } from "./protocol.ts";
import { trial, type Task } from "./trial.ts";

type Result = ReturnType<typeof trial>;
export function row(
	run: Assignment,
	task: Task,
	result: Result | null,
): Row & { cached: number | null; turns: number | null; modified: number | null; regressions: number | null } {
	const { id, pair, arm, model, variant, language } = run;
	const assignment = {
		id,
		pair,
		arm,
		model: model.id,
		variant,
		language,
		task: task.id,
		category: task.category,
		split: task.id === "sealed" ? "held-out" : task.refusal ? "negative" : "development",
	} as const;
	if (!result)
		return {
			...assignment,
			success: false,
			common: false,
			failure: "incomplete",
			violations: [],
			input: null,
			output: null,
			cost: null,
			cached: null,
			turns: null,
			modified: null,
			regressions: null,
			durationMs: null,
			verificationMs: null,
		};
	const { success, common, failure, durationMs, verificationMs, turns } = result;
	const total = (key: keyof Usage) => {
		if (
			!turns.length ||
			failure?.startsWith("transport") ||
			failure === "timeout" ||
			turns.some((t) => t.reply[key] === null)
		)
			return null;
		return turns.reduce((sum, t) => sum + t.reply[key]!, 0);
	};
	const violations = [...result.violations];
	if (result.regressions.length) violations.push("regression");
	return {
		...assignment,
		success,
		common,
		violations,
		failure,
		input: total("input"),
		output: total("output"),
		cost: total("cost"),
		cached: total("cached"),
		durationMs,
		verificationMs,
		turns: turns.length,
		modified: result.changed.length,
		regressions: result.regressions.length,
	};
}

async function execute(study: Study, out: string, heldout?: string) {
	const manifest = freeze(study);
	if (heldout && (study !== "policy" || !existsSync(join(out, "development.json"))))
		throw Error("first finish policy development");
	const once = journal(out, manifest);
	preflight([...new Set(manifest.runs.map((run) => run.language))]);
	const entries: { run: Assignment; task: Task; result: Result | null }[] = [];
	for (const run of manifest.runs) {
		if (run.task === "sealed" && !heldout) break;
		const task = await taskFor(run, heldout);
		if (task.id !== run.task) throw Error("task identity mismatch");
		const previous =
			study === "evolution" || study === "replication"
				? entries.filter((e) => e.run.variant === run.variant && e.result?.success)
				: [];
		const start = previous.at(-1)?.result?.files;
		const prior = previous.map((e) => e.task).filter((t) => !(task.id === "retire-show" && t.id === "show"));
		const result = once(
			run.id,
			() =>
				trial({
					language: run.language,
					variant: run.variant,
					task,
					model: { ...run.model, command: adapter },
					budget: manifest.budget,
					...(start ? { start } : {}),
					prior,
				}),
			process.env["ABANDON_ATTEMPT"] === run.id ? () => null : undefined,
		);
		entries.push({ run, task, result });
		console.log(
			run.id,
			run.model.id,
			run.variant,
			result ? (result.failure ?? "pass") : "incomplete",
			result?.durationMs,
		);
	}
	const rows = entries.map((e) => row(e.run, e.task, e.result));
	const complete = rows.length === manifest.runs.length;
	const save = (name: string, value: unknown) =>
		writeFileSync(join(out, `${name}.json`), JSON.stringify(value, null, 2) + "\n");
	if (!complete) {
		save("development", rows);
		return;
	}
	save("rows", rows);
	if (study === "policy") {
		const report = analyze(rows, manifest.minimumEffect);
		save("analysis", report);
		const selected = studies.policy.arms[report.decision === "accept" ? 1 : 0];
		save("selection", { revision: manifest.revision, decision: report.decision, selected, issues: report.issues });
		console.log(report.decision, selected, report.issues);
	} else save("analysis", study === "architecture" ? architecture(rows) : describe(rows));
}

if (import.meta.main) {
	const [name, out, heldout, ...extra] = process.argv.slice(2);
	if (!name || !Object.hasOwn(studies, name) || !out || extra.length)
		throw Error("usage: bun lab/run.ts architecture|policy|evolution|replication OUT [SEALED_MODULE]");
	await execute(name as Study, resolve(out), heldout ? resolve(heldout) : undefined);
}
