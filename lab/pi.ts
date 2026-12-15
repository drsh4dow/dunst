import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const [id, thinking] = process.argv.slice(2);
if (!id || !thinking) throw Error("usage: bun pi.ts provider/model thinking");
const extension = process.env["MODEL_PROVIDER_EXTENSION"];
const run = spawnSync(
	"pi",
	[
		"--offline",
		"--no-extensions",
		...(extension ? ["-e", extension] : []),
		"--no-mcp",
		"--no-tools",
		"--no-context-files",
		"--no-prompt-templates",
		"--no-skills",
		"--no-session",
		"--no-approve",
		"--model",
		id,
		"--thinking",
		thinking,
		"--mode",
		"json",
		"-p",
		"--system-prompt",
		"You are a software engineer. Implement the user's request in the supplied repository. Follow the requested output format exactly.",
	],
	{ input: readFileSync(0), encoding: "utf8", maxBuffer: 16777216 },
);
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
