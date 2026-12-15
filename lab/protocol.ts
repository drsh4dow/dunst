import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { corpus, type Task, type Variant } from "./trial.ts";
import type { Language } from "./sandbox/index.ts";

export const seal = "b1f5e80745b5d56337e060f91c600a04f756a428d18c9fae3250dcf47d0311c7";
export const models = [
	{ id: "openai-codex/gpt-6.3-astra", thinking: "low" },
	{ id: "ultra-a/claude-haiku-4-5", thinking: "off" },
];
export const budget = { turns: 2, ms: 90000 };
export const minimumEffect = 0.15;
const roadmap = ["show", "list", "reset", "retire-show"] as const;
export const studies = {
	architecture: { arms: ["conventional", "dunst"], tasks: ["list", "stock-shortages", "hours-csv"], repeats: 2 },
	policy: {
		arms: ["dunst", "instructed"],
		tasks: [
			"show",
			"reset",
			"stock-sellout",
			"stock-shortages",
			"stock-dock",
			"hours-project",
			"hours-csv",
			"hours-selection",
			"conflict",
			"sealed",
		],
		repeats: 1,
	},
	evolution: { arms: ["conventional", "dunst"], tasks: roadmap, repeats: 1 },
	replication: { arms: ["dunst", "instructed"], tasks: roadmap, repeats: 1 },
} as const;
export type Study = keyof typeof studies;
export type Assignment = {
	id: string;
	pair: string;
	model: (typeof models)[number];
	arm: "control" | "treatment";
	variant: Variant;
	language: Language;
	task: string;
};
export function assignments(study: Study) {
	const { arms, tasks, repeats } = studies[study];
	const runs: Assignment[] = [];
	for (const [t, task] of tasks.entries()) {
		const language = task.startsWith("hours-") ? "rust" : task.startsWith("stock-") ? "typescript" : "python";
		for (const [m, model] of models.entries()) {
			if (tasks === roadmap && m !== 0) continue;
			for (let r = 0; r < repeats; r++) {
				const pair = `${task}-${m}-${r}`;
				for (const a of (t + m + r) % 2 ? [1, 0] : [0, 1])
					runs.push({
						id: `${pair}-${a}`,
						pair,
						model,
						arm: a ? "treatment" : "control",
						variant: arms[a]!,
						language,
						task,
					});
			}
		}
	}
	return runs;
}

export const digest = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
export async function taskFor(run: Assignment, heldout?: string): Promise<Task> {
	if (run.task === "sealed") {
		if (!heldout || digest(readFileSync(heldout)) !== seal) throw Error("wrong held-out revision");
		return (await import(heldout)).task;
	}
	if (run.task === "retire-show") return corpus.python.retirement;
	const task = corpus[run.language].tasks.find((t) => t.id === run.task);
	if (!task) throw Error(`unknown task ${run.task}`);
	return task;
}

export const adapter = [process.execPath, join(import.meta.dir, "contributor/pi.ts")];
const capture = (tool: string, ...args: string[]) =>
	execFileSync(tool, args, { encoding: "utf8", cwd: import.meta.dir }).trim();
export function freeze(study: Study) {
	if (capture("git", "status", "--porcelain")) throw Error("commit the protocol and all code before running");
	const extension = process.env["MODEL_PROVIDER_EXTENSION"];
	const host = {
		bun: Bun.version,
		python: capture("python", "-V"),
		runtime: capture("/usr/bin/python3", "-V"),
		rust: capture("rustc", "-Vv"),
		box: capture("bwrap", "--version"),
		pi: capture("pi", "--version"),
		extension: extension ? digest(readFileSync(extension)) : null,
	};
	return {
		study,
		revision: capture("git", "rev-parse", "HEAD"),
		host,
		models,
		budget,
		minimumEffect,
		seal,
		runs: assignments(study),
	};
}
