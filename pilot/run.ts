import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { checkPreflight, runPairedPilot } from "./runner.ts";
import { ALL_ARMS, type AgentExecutionResult, type PilotRunOptions, type PolicyArm } from "./types.ts";

type CliRequest =
	| { readonly kind: "help" }
	| { readonly kind: "run"; readonly options: Omit<PilotRunOptions, "outDir">; readonly outDir: string | null }
	| { readonly kind: "invalid"; readonly message: string };

const USAGE = `usage: bun pilot/run.ts --agent-cmd <cmd> [--out <dir>] [--timeout-ms <ms>] [--arms actionable,generic] [--keep-workspaces]

  --agent-cmd <cmd>    shell command run in each workspace; {prompt} and {prompt_file} expand to already-quoted arguments holding the request text and its file path, so do not wrap them in quotes; stdin carries the request text
  --out <dir>          directory for report.json and per-arm logs (default: a fresh temp dir)
  --timeout-ms <ms>    agent time limit per arm (default: 120000)
  --arms <csv>         arms to run, in order (default: actionable,generic)
  --keep-workspaces    keep each arm's workspace and print its path
  -h, --help           print this help
`;

const DEFAULT_TIMEOUT_MS = 120_000;
const MAX_TIMEOUT_MS = 2_147_483_647;
const VALUE_FLAGS = new Set(["--agent-cmd", "--out", "--timeout-ms", "--arms"]);
const KNOWN_FLAGS = new Set([...VALUE_FLAGS, "--keep-workspaces", "--help", "-h"]);

function isPolicyArm(value: string): value is PolicyArm {
	return ALL_ARMS.some((arm) => arm === value);
}

function parseArms(csv: string): readonly [PolicyArm, ...PolicyArm[]] | string {
	const names = csv.split(",").map((name) => name.trim());
	const arms: PolicyArm[] = [];
	for (const name of names) {
		if (!isPolicyArm(name)) return `--arms: unknown arm "${name}"; choose from ${ALL_ARMS.join(", ")}`;
		if (arms.includes(name)) return `--arms: "${name}" appears twice`;
		arms.push(name);
	}
	const [first, ...rest] = arms;
	if (first === undefined) return "--arms: name at least one arm";
	return [first, ...rest];
}

function parseTimeout(text: string): number | string {
	const value = Number(text);
	if (!/^\d+$/u.test(text) || !Number.isSafeInteger(value) || value <= 0)
		return `--timeout-ms: "${text}" is not a positive integer`;
	if (value > MAX_TIMEOUT_MS) return `--timeout-ms: "${text}" exceeds the maximum of ${MAX_TIMEOUT_MS}`;
	return value;
}

function parseCli(argv: readonly string[]): CliRequest {
	const values = new Map<string, string>();
	let keepWorkspaces = false;

	for (let index = 0; index < argv.length; index += 1) {
		const flag = argv[index] ?? "";
		if (flag === "--help" || flag === "-h") return { kind: "help" };
		if (flag === "--keep-workspaces") {
			keepWorkspaces = true;
			continue;
		}
		if (!VALUE_FLAGS.has(flag)) return { kind: "invalid", message: `unknown argument "${flag}"` };
		const value = argv[index + 1];
		if (value === undefined || KNOWN_FLAGS.has(value))
			return { kind: "invalid", message: `${flag} requires a value` };
		values.set(flag, value);
		index += 1;
	}

	const agentCmd = values.get("--agent-cmd");
	if (agentCmd === undefined || agentCmd.trim() === "") return { kind: "invalid", message: "--agent-cmd is required" };

	const timeoutMs = parseTimeout(values.get("--timeout-ms") ?? String(DEFAULT_TIMEOUT_MS));
	if (typeof timeoutMs === "string") return { kind: "invalid", message: timeoutMs };

	const arms = parseArms(values.get("--arms") ?? ALL_ARMS.join(","));
	if (typeof arms === "string") return { kind: "invalid", message: arms };

	const outDir = values.get("--out");
	if (outDir !== undefined && outDir.trim() === "") return { kind: "invalid", message: "--out needs a directory" };

	return { kind: "run", options: { agentCmd, timeoutMs, arms, keepWorkspaces }, outDir: outDir ?? null };
}

function describeAgent(agent: AgentExecutionResult): string {
	switch (agent.kind) {
		case "exited":
			return `exited ${agent.exitCode}${agent.signal === null ? "" : ` (${agent.signal})`} in ${agent.durationMs} ms`;
		case "timed_out":
			return `timed out at ${agent.timeoutMs} ms after ${agent.durationMs} ms`;
		case "spawn_error":
			return `failed to start: ${agent.message}`;
		default: {
			const unhandled: never = agent;
			throw new Error(`unknown agent result ${JSON.stringify(unhandled)}`);
		}
	}
}

async function main(argv: readonly string[]): Promise<number> {
	const request = parseCli(argv);
	switch (request.kind) {
		case "help":
			process.stdout.write(USAGE);
			return 0;
		case "invalid":
			process.stderr.write(`error: ${request.message}\n${USAGE}`);
			return 2;
		case "run":
			break;
		default: {
			const unhandled: never = request;
			throw new Error(`unknown request ${JSON.stringify(unhandled)}`);
		}
	}

	const missing = checkPreflight();
	if (missing.length > 0) {
		process.stderr.write(`error: required tools missing from PATH: ${missing.join(", ")}\n`);
		return 2;
	}

	const outDir = request.outDir ?? mkdtempSync(join(tmpdir(), "dunst-pilot-out-"));
	const { report, reportPath } = await runPairedPilot({ ...request.options, outDir });
	const lines = [`task ${report.taskId}`, `arms ${report.arms.map((arm) => arm.arm).join(", ")}`];
	for (const arm of report.arms) {
		const passed = arm.checks.filter((check) => check.passed).length;
		lines.push(
			`${arm.arm}: agent ${describeAgent(arm.agent)}; arm ${arm.totalDurationMs} ms; tamper ${arm.tamper.clean ? "clean" : "found"}; checks ${passed}/${arm.checks.length} passed; all checks passed ${arm.allChecksPassed}`,
		);
		if (arm.workspacePath !== null) lines.push(`${arm.arm}: workspace ${arm.workspacePath}`);
	}
	lines.push(`report ${reportPath}`);
	process.stdout.write(`${lines.join("\n")}\n`);
	return 0;
}

process.exitCode = await main(process.argv.slice(2));
