import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { preflight } from "./sandbox/index.ts";
import { corpus, trial } from "./trial.ts";

const directory = process.argv[2];
if (!directory) throw Error("usage: bun lab/baseline.ts OUT");
const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim();
if (git("status", "--porcelain")) throw Error("need clean revision");
const model = {
	id: "ultra-a/claude-haiku-4-5",
	thinking: "off",
	command: [process.execPath, join(import.meta.dir, "contributor/pi.ts")],
};
const protocol = {
	revision: git("rev-parse", "HEAD"),
	product: git("rev-parse", "HEAD:templates/fixtures/python/sample"),
	kit: git("rev-parse", "HEAD:templates/python"),
	task: corpus.python.tasks.find((t) => t.id === "list")!,
	model,
	budget: { ms: 120000, turns: 3 },
	arms: ["actionable", "generic"] as const,
};
preflight(["python"]);
const out = resolve(directory);
mkdirSync(out, { mode: 0o700 });
const record = (name: string, data: unknown) =>
	writeFileSync(join(out, `${name}.json`), JSON.stringify(data, null, 2) + "\n", { flag: "wx", mode: 0o600 });
record("protocol", protocol);
for (const variant of protocol.arms) {
	const result = trial({ ...protocol, language: "python", variant });
	record(variant, result);
	console.log(
		variant,
		result.durationMs,
		result.failure,
		result.changed,
		result.turns.map((t) => [t.reply.input, t.reply.output, t.feedback.exposed]),
	);
}
