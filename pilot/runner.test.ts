import { expect, test } from "bun:test";
import { tmpdir } from "node:os";

import { runCommand } from "./command.ts";
import { expandAgentCommand } from "./runner.ts";

test("expandAgentCommand passes $ replacement patterns and placeholder text through the shell unchanged", () => {
	const prompt = "keep $& and $$ and $' and $` and {prompt_file} as typed";
	const promptFile = "/scratch/$&/request.txt";
	const command = expandAgentCommand("printf '%s\\n' {prompt} {prompt_file}", prompt, promptFile);
	const printed = runCommand({ program: "sh", args: ["-c", command], cwd: tmpdir(), env: {}, timeoutMs: 10_000 });

	expect(printed).toMatchObject({ exitCode: 0, failure: null, stdout: `${prompt}\n${promptFile}\n` });
});
