import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

type Pi = { on(event: "before_provider_request", handler: (event: unknown, ctx: { abort(): void }) => void): void };

export default function singleRequest(pi: Pi) {
	let requested = false;
	pi.on("before_provider_request", (_, ctx) => {
		if (requested) ctx.abort();
		requested = true;
	});
}

if (import.meta.main) {
	const [id, thinking] = process.argv.slice(2);
	if (!id || !thinking) throw Error("usage: bun pi.ts provider/model thinking");
	const extension = process.env["MODEL_PROVIDER_EXTENSION"];
	const args = [
		"--offline",
		"--no-extensions",
		...(extension ? ["-e", resolve(extension)] : []),
		"-e",
		import.meta.path,
		"--no-mcp",
		"--no-tools",
		"--no-context-files",
		"--no-prompt-templates",
		"--no-skills",
		"--no-session",
		"--approve",
		"--model",
		id,
		"--thinking",
		thinking,
		"--mode",
		"json",
		"-p",
		"--system-prompt",
		"You are a software engineer. Implement the user's request in the supplied repository. Follow the requested output format exactly.",
	];
	const settings = {
		retry: { enabled: false, maxRetries: 0, provider: { maxRetries: 0 } },
		compaction: { enabled: false },
		transport: "sse",
	};
	const cwd = mkdtempSync(join(tmpdir(), "pi-"));
	let run;
	try {
		mkdirSync(join(cwd, ".pi"));
		writeFileSync(join(cwd, ".pi/settings.json"), JSON.stringify(settings));
		run = spawnSync("pi", args, { cwd, input: readFileSync(0), encoding: "utf8", maxBuffer: 16777216 });
	} finally {
		rmSync(cwd, { recursive: true, force: true });
	}
	if (run.error) throw run.error;
	if (run.status !== 0) throw Error(`provider exited ${run.status}: ${run.stderr.slice(-300)}`);
	const messages = run.stdout
		.trim()
		.split("\n")
		.map((line) => JSON.parse(line))
		.filter((event) => event.type === "message_end" && event.message.role === "assistant");
	const response = messages[0]?.message;
	if (messages.length !== 1 || response.stopReason !== "stop")
		throw Error(`incomplete response: ${response?.stopReason ?? "missing"}`);
	const usage = response.usage;
	const text = response.content
		.flatMap((item: { type: string; text: string }) => (item.type === "text" ? [item.text] : []))
		.join("");
	console.log(
		JSON.stringify({
			text,
			model: `${response.provider}/${response.model}`,
			input: usage ? usage.input + usage.cacheRead + usage.cacheWrite : null,
			cached: usage?.cacheRead ?? null,
			output: usage?.output ?? null,
			cost: usage?.cost?.total || null,
		}),
	);
}
