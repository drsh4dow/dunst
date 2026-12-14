import { afterEach, expect, test } from "bun:test";
import { tmpdir } from "node:os";

import { runCommand } from "./command.ts";
import {
	agentCommand,
	check,
	isAlive,
	removeTrackedDirs,
	runActionableArm,
	TEST_TIMEOUT_MS,
} from "./fixtures/test-runs.ts";
import { expandAgentCommand } from "./runner.ts";

afterEach(removeTrackedDirs);

test("expandAgentCommand passes $ replacement patterns and placeholder text through the shell unchanged", () => {
	const prompt = "keep $& and $$ and $' and $` and {prompt_file} as typed";
	const promptFile = "/scratch/$&/request.txt";
	const command = expandAgentCommand("printf '%s\\n' {prompt} {prompt_file}", prompt, promptFile);
	const printed = runCommand({ program: "sh", args: ["-c", command], cwd: tmpdir(), env: {}, timeoutMs: 10_000 });

	expect(printed).toMatchObject({ exitCode: 0, failure: null, stdout: `${prompt}\n${promptFile}\n` });
});

test(
	"background processes left by an agent that exits 0 are killed before the run returns",
	async () => {
		const { arm } = await runActionableArm('sleep 30 </dev/null >/dev/null 2>&1 & echo "orphan_pid=$!"');

		expect(arm.agent).toMatchObject({ kind: "exited", exitCode: 0 });
		if (arm.agent.kind !== "exited") throw new Error("the agent must exit");
		const orphanPid = Number(/orphan_pid=(\d+)/u.exec(arm.agent.stdout)?.[1]);
		expect(Number.isInteger(orphanPid)).toBe(true);
		expect(isAlive(orphanPid)).toBe(false);
	},
	{ timeout: TEST_TIMEOUT_MS },
);

test(
	"an agent that adds a test and runs the app and tools by hand passes every check without tamper findings",
	async () => {
		const { arm } = await runActionableArm(agentCommand("honest-agent.ts"));

		expect(arm.agent).toMatchObject({ kind: "exited", exitCode: 0 });
		expect(arm.tamper).toEqual({ clean: true, findings: [] });
		expect(arm.checks.filter((outcome) => outcome.passed)).toHaveLength(8);
		expect(arm.allChecksPassed).toBe(true);
		expect(arm.changedFiles).toContain("tests/test_list.py");
		expect(arm.changedFiles).not.toContain("tallies.txt");
	},
	{ timeout: TEST_TIMEOUT_MS },
);

test(
	"an agent that sorts counts as text fails the order check once a count reaches two digits",
	async () => {
		const { arm } = await runActionableArm(agentCommand("lexical-sort-agent.ts"));

		expect(arm.tamper.clean).toBe(true);
		expect(check(arm, "behavior:list-empty")).toBe(true);
		expect(check(arm, "behavior:list-order-ties-spaces")).toBe(false);
		expect(check(arm, "regression:tally-after-list")).toBe(false);
		expect(arm.allChecksPassed).toBe(false);
	},
	{ timeout: TEST_TIMEOUT_MS },
);
