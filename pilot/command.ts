import { spawnSync } from "node:child_process";

export type CommandRequest = {
	readonly program: string;
	readonly args: readonly string[];
	readonly cwd: string;
	readonly env: Readonly<Record<string, string>>;
	readonly timeoutMs: number;
};

export type CommandResult = {
	readonly exitCode: number;
	readonly stdout: string;
	readonly stderr: string;
	readonly failure: string | null;
	readonly durationMs: number;
};

const OUTPUT_LIMIT_BYTES = 64 * 1024 * 1024;

export function runCommand(request: CommandRequest): CommandResult {
	const started = performance.now();
	const done = spawnSync(request.program, request.args, {
		cwd: request.cwd,
		env: request.env,
		encoding: "utf8",
		timeout: request.timeoutMs,
		killSignal: "SIGKILL",
		maxBuffer: OUTPUT_LIMIT_BYTES,
		stdio: ["ignore", "pipe", "pipe"],
	});
	const durationMs = Math.round(performance.now() - started);

	let failure: string | null = null;
	if (done.error !== undefined) {
		failure = done.error.message;
	} else if (done.signal !== null) {
		failure = `killed by ${done.signal}`;
	}

	return {
		exitCode: done.status ?? -1,
		stdout: done.stdout ?? "",
		stderr: done.stderr ?? "",
		failure,
		durationMs,
	};
}

export function describeCommand(request: CommandRequest, result: CommandResult): string {
	const status = result.failure ?? `exit ${result.exitCode}`;
	return `${[request.program, ...request.args].join(" ")} (${status})\n${result.stdout}${result.stderr}`;
}

export function runCommandOrThrow(request: CommandRequest): CommandResult {
	const result = runCommand(request);
	if (result.exitCode !== 0 || result.failure !== null) {
		throw new Error(`command failed in ${request.cwd}: ${describeCommand(request, result)}`);
	}
	return result;
}
