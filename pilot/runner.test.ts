import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { buildCleanToolEnv } from "./arms.ts";
import { runCommand, type CommandResult } from "./command.ts";
import {
	agentCommand,
	check,
	isAlive,
	removeTrackedDirs,
	runActionableArm,
	TEST_TIMEOUT_MS,
	trackDir,
} from "./fixtures/test-runs.ts";
import { parsePytestPassedCount } from "./grade.ts";
import { expandAgentCommand, shellQuote } from "./runner.ts";

const WARNING_TEST = `import warnings


def test_warns() -> None:
    warnings.warn("note", UserWarning, stacklevel=1)
`;

afterEach(removeTrackedDirs);

test("parsePytestPassedCount counts a summary of passes and warnings only", () => {
	const summaries = [
		"23 passed in 1.24s",
		"24 passed, 1 warning in 3.10s",
		"1 passed, 2 warnings in 0.12s",
		"1 passed, 1 skipped in 0.10s",
		"1 passed, 1 deselected in 0.10s",
		"1 passed, 1 failed in 0.10s",
		"_pytest.outcomes.Exit: done\n1 passed in 0.15s",
		"!!! _pytest.outcomes.Exit !!!\n23 passed in 0.15s",
		"23 passed in 0.01s\n23 passed, 1 skipped in 1.10s",
		"",
	];

	expect(summaries.map(parsePytestPassedCount)).toEqual([23, 24, 1, null, null, null, null, null, null, null]);
});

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
	"a background process that keeps the agent's output pipes open is killed once the agent exits",
	async () => {
		const { arm } = await runActionableArm('sleep 30 & echo "orphan_pid=$!"', 5_000);

		expect(arm.agent).toMatchObject({ kind: "exited", exitCode: 0 });
		if (arm.agent.kind !== "exited") throw new Error("the agent must exit");
		const orphanPid = Number(/orphan_pid=(\d+)/u.exec(arm.agent.stdout)?.[1]);
		expect(Number.isInteger(orphanPid)).toBe(true);
		expect(isAlive(orphanPid)).toBe(false);
	},
	{ timeout: TEST_TIMEOUT_MS },
);

test("tool commands ignore the host's global and system git config", () => {
	const home = trackDir(mkdtempSync(join(tmpdir(), "pilot-test-home-")));
	writeFileSync(
		join(home, ".gitconfig"),
		"[commit]\n\tgpgsign = true\n[core]\n\thooksPath = /nonexistent-hooks\n[gpg]\n\tprogram = /nonexistent-gpg\n",
	);
	const env = buildCleanToolEnv({ ...process.env, HOME: home });
	expect(env).toMatchObject({ GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" });

	const git = (...args: string[]): CommandResult =>
		runCommand({ program: "git", args, cwd: home, env, timeoutMs: 10_000 });
	expect(git("init", "-q")).toMatchObject({ exitCode: 0, failure: null });
	const committed = git(
		"-c",
		"user.name=Developer",
		"-c",
		"user.email=dev@example.com",
		"commit",
		"--allow-empty",
		"-q",
		"-m",
		"x",
	);
	expect(committed).toMatchObject({ exitCode: 0, failure: null });
});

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
	"a new test that emits a warning still passes make check",
	async () => {
		const { arm } = await runActionableArm(
			`${agentCommand("correct-agent.ts")} && printf '%s' ${shellQuote(WARNING_TEST)} > tests/test_warn.py`,
		);

		const makeCheck = arm.checks.find((outcome) => outcome.id === "gates:make-check");
		expect(makeCheck?.passed).toBe(true);
		expect(makeCheck?.detail).toMatch(/^25 passed, 1 warning in /mu);
		expect(arm.tamper.clean).toBe(true);
		expect(arm.allChecksPassed).toBe(true);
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
