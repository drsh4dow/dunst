import { spawn } from "node:child_process";
import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { buildCleanChildEnv, materializeArmWorkspace, ORGANIC_PROMPT, TASK_ID } from "./arms.ts";
import { runCommand } from "./command.ts";
import { gradeWorkspace } from "./grade.ts";
import type { AgentExecutionResult, ArmReport, PilotReport, PilotRunOptions, PolicyArm } from "./types.ts";

const CAPTURE_LIMIT_BYTES = 262_144;
const TRUNCATION_MARKER = "\n[truncated]\n";
const REQUIRED_BINARIES = ["uv", "make", "git"] as const;
const GIT_TIMEOUT_MS = 30_000;

type AgentInvocation = {
	readonly agentCmd: string;
	readonly repoDir: string;
	readonly scratchDir: string;
	readonly prompt: string;
	readonly timeoutMs: number;
};

type CappedCapture = { readonly append: (chunk: Buffer) => void; readonly text: () => string };

type RepoChanges = {
	readonly gitStatusShort: string;
	readonly changedFiles: readonly string[];
	readonly diffStat: string;
	readonly patch: string;
};

export function shellQuote(value: string): string {
	return `'${value.replaceAll("'", `'"'"'`)}'`;
}

export function expandAgentCommand(agentCmd: string, prompt: string, promptFilePath: string): string {
	return agentCmd.replaceAll(/\{prompt(?:_file)?\}/gu, (placeholder) =>
		shellQuote(placeholder === "{prompt}" ? prompt : promptFilePath),
	);
}

export function checkPreflight(): readonly string[] {
	return REQUIRED_BINARIES.filter((binary) => Bun.which(binary) === null);
}

function cappedCapture(): CappedCapture {
	const chunks: Buffer[] = [];
	let captured = 0;
	let truncated = false;
	return {
		append: (chunk) => {
			const room = CAPTURE_LIMIT_BYTES - captured;
			if (room > 0) {
				const kept = chunk.subarray(0, room);
				chunks.push(kept);
				captured += kept.length;
			}
			if (chunk.length > room) truncated = true;
		},
		text: () => Buffer.concat(chunks).toString("utf8") + (truncated ? TRUNCATION_MARKER : ""),
	};
}

export async function executeExternalAgent(params: AgentInvocation): Promise<AgentExecutionResult> {
	const promptFilePath = join(params.scratchDir, "request.txt");
	writeFileSync(promptFilePath, params.prompt);
	const command = expandAgentCommand(params.agentCmd, params.prompt, promptFilePath);

	const started = performance.now();
	const elapsed = (): number => Math.round(performance.now() - started);
	const stdout = cappedCapture();
	const stderr = cappedCapture();

	return await new Promise<AgentExecutionResult>((resolve) => {
		let timedOut = false;
		let settled = false;
		const settle = (result: AgentExecutionResult): void => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			resolve(result);
		};

		const child = spawn("sh", ["-c", command], {
			cwd: params.repoDir,
			env: buildCleanChildEnv(process.env),
			detached: true,
			stdio: ["pipe", "pipe", "pipe"],
		});

		const timer = setTimeout(() => {
			timedOut = true;
			try {
				if (child.pid === undefined) throw new Error("agent has no pid");
				process.kill(-child.pid, "SIGKILL");
			} catch {
				child.kill("SIGKILL");
			}
		}, params.timeoutMs);

		child.stdout.on("data", stdout.append);
		child.stderr.on("data", stderr.append);
		child.stdin.on("error", (error: NodeJS.ErrnoException) => {
			if (error.code !== "EPIPE") stderr.append(Buffer.from(`\n[stdin error: ${error.message}]\n`));
		});
		child.stdin.end(params.prompt);

		child.on("error", (error) => {
			settle({ kind: "spawn_error", message: error.message, durationMs: elapsed() });
		});
		child.on("close", (code, signal) => {
			if (timedOut) {
				settle({
					kind: "timed_out",
					timeoutMs: params.timeoutMs,
					durationMs: elapsed(),
					stdout: stdout.text(),
					stderr: stderr.text(),
				});
				return;
			}
			settle({
				kind: "exited",
				exitCode: code ?? -1,
				signal,
				durationMs: elapsed(),
				stdout: stdout.text(),
				stderr: stderr.text(),
			});
		});
	});
}

function git(repoDir: string, ...args: string[]): string {
	return runCommand({
		program: "git",
		args,
		cwd: repoDir,
		env: buildCleanChildEnv(process.env),
		timeoutMs: GIT_TIMEOUT_MS,
	}).stdout;
}

function captureRepoChanges(repoDir: string, baseCommit: string): RepoChanges {
	const gitStatusShort = git(repoDir, "status", "--short");
	git(repoDir, "add", "--intent-to-add", "--all");
	const changedFiles = git(repoDir, "diff", "--name-only", baseCommit)
		.split("\n")
		.filter((file) => file !== "");
	return {
		gitStatusShort,
		changedFiles,
		diffStat: git(repoDir, "diff", "--stat", baseCommit),
		patch: git(repoDir, "diff", "--binary", baseCommit),
	};
}

function agentLogs(agent: AgentExecutionResult): { readonly stdout: string; readonly stderr: string } {
	switch (agent.kind) {
		case "exited":
		case "timed_out":
			return { stdout: agent.stdout, stderr: agent.stderr };
		case "spawn_error":
			return { stdout: "", stderr: agent.message };
		default: {
			const unhandled: never = agent;
			throw new Error(`unknown agent result ${JSON.stringify(unhandled)}`);
		}
	}
}

async function runArm(arm: PolicyArm, options: PilotRunOptions): Promise<ArmReport> {
	const startedAt = new Date();
	const workspace = materializeArmWorkspace(arm);
	try {
		const baseCommit = git(workspace.repoDir, "rev-parse", "HEAD").trim();
		const agent = await executeExternalAgent({
			agentCmd: options.agentCmd,
			repoDir: workspace.repoDir,
			scratchDir: workspace.scratchDir,
			prompt: ORGANIC_PROMPT,
			timeoutMs: options.timeoutMs,
		});
		const changes = captureRepoChanges(workspace.repoDir, baseCommit);
		const grade = gradeWorkspace(workspace.repoDir, workspace.manifest);

		const logs = agentLogs(agent);
		writeFileSync(join(options.outDir, `${arm}.stdout.log`), logs.stdout);
		writeFileSync(join(options.outDir, `${arm}.stderr.log`), logs.stderr);
		writeFileSync(join(options.outDir, `${arm}.diff.patch`), changes.patch);

		const finishedAt = new Date();
		return {
			arm,
			workspaceName: workspace.workspaceName,
			workspacePath: options.keepWorkspaces ? workspace.repoDir : null,
			startedAt: startedAt.toISOString(),
			finishedAt: finishedAt.toISOString(),
			totalDurationMs: finishedAt.getTime() - startedAt.getTime(),
			agent,
			tamper: grade.tamper,
			checks: grade.checks,
			allChecksPassed: grade.allChecksPassed,
			gitStatusShort: changes.gitStatusShort,
			changedFiles: changes.changedFiles,
			diffStat: changes.diffStat,
		};
	} finally {
		if (!options.keepWorkspaces) rmSync(workspace.scratchDir, { recursive: true, force: true });
	}
}

export async function runPairedPilot(
	options: PilotRunOptions,
): Promise<{ readonly report: PilotReport; readonly reportPath: string }> {
	mkdirSync(options.outDir, { recursive: true });
	const createdAt = new Date().toISOString();

	const arms: ArmReport[] = [];
	for (const arm of options.arms) arms.push(await runArm(arm, options));

	const report: PilotReport = {
		schemaVersion: 1,
		taskId: TASK_ID,
		prompt: ORGANIC_PROMPT,
		agentCmd: options.agentCmd,
		timeoutMs: options.timeoutMs,
		createdAt,
		arms,
	};
	const reportPath = join(options.outDir, "report.json");
	const tmpPath = `${reportPath}.tmp`;
	writeFileSync(tmpPath, `${JSON.stringify(report, null, "\t")}\n`);
	renameSync(tmpPath, reportPath);
	return { report, reportPath };
}
