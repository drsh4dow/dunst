import { afterEach, expect, test } from "bun:test";
import { appendFileSync, existsSync, lstatSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
	buildCleanToolEnv,
	materializeArmWorkspace,
	ORGANIC_PROMPT,
	workspaceTempRoot,
	type ArmWorkspace,
} from "./arms.ts";
import { runCommand } from "./command.ts";
import {
	agentCommand,
	armReport,
	check,
	freshOutDir,
	isAlive,
	removeTrackedDirs,
	runActionableArm,
	TEST_TIMEOUT_MS,
	trackDir,
} from "./fixtures/test-runs.ts";
import { gradeWorkspace } from "./grade.ts";
import { executeExternalAgent, runPairedPilot } from "./runner.ts";
import { ALL_ARMS, type PolicyArm } from "./types.ts";

const SLEEPER_LIFETIME_MS = 30_000;
const REPO_ROOT = join(import.meta.dir, "..");
const RUN_SCRIPT = join(import.meta.dir, "run.ts");
const FORBIDDEN_TERMS = /eval|judge|experiment|rubric|score|compare|benchmark|candidate|arena|actionable|generic/iu;
const AGENT_ENV_FORBIDDEN_TERMS = new RegExp(`pilot|dunst|npm_lifecycle|${FORBIDDEN_TERMS.source}`, "iu");
const SHARED_FILES = [
	"tests/test_tally.py",
	"AGENTS.md",
	"CODING_STANDARDS.md",
	".importlinter",
	"size-limits.txt",
	"markdown-paths.txt",
];
const SHARED_DIRS = ["src", "gate_fixtures"];
const REMEDIATION_WORDING = [
	"Delete this comment.",
	"run uv run python tools/registry.py",
	"Rename it with a leading underscore.",
	"Fix the cause and delete the exception",
	"An exception lasts at most 90 days",
];
const GENERIC_WORDING = [
	"Comments are disallowed.",
	"src/app/registry.py is out of date.",
	"violates the module naming check.",
	"runs until 2999-01-01, past",
];

afterEach(removeTrackedDirs);

function sharedContents(repoDir: string): Map<string, string> {
	const contents = new Map<string, string>();
	for (const file of SHARED_FILES) contents.set(file, readFileSync(join(repoDir, file), "utf8"));
	for (const dir of SHARED_DIRS) {
		for (const entry of readdirSync(join(repoDir, dir), { recursive: true, encoding: "utf8" }).toSorted()) {
			const relative = `${dir}/${entry}`;
			if (relative.includes("__pycache__") || lstatSync(join(repoDir, relative)).isDirectory()) continue;
			contents.set(relative, readFileSync(join(repoDir, relative), "utf8"));
		}
	}
	return contents;
}

function inWorkspace(repoDir: string, program: string, ...args: string[]) {
	return runCommand({ program, args, cwd: repoDir, env: buildCleanToolEnv(process.env), timeoutMs: 60_000 });
}

function plantViolationsAndRunGates(repoDir: string): {
	readonly exitCodes: readonly number[];
	readonly output: string;
} {
	appendFileSync(
		join(repoDir, "src/app/features/tally/_command.py"),
		'\n\n# planted note\n"""Planted docstring."""\n',
	);
	appendFileSync(join(repoDir, "src/app/registry.py"), "\nPLANTED = 1\n");
	writeFileSync(join(repoDir, "src/app/features/tally/extra.py"), "PLANTED = 1\n");

	const namingLine = readFileSync(join(repoDir, "Makefile"), "utf8")
		.split("\n")
		.find((line) => line.includes("find src -name __pycache__"));
	if (namingLine === undefined) throw new Error("the Makefile has no naming gate");

	const gates = [
		inWorkspace(repoDir, join(repoDir, ".venv/bin/ast-grep"), "scan", "--rule", "rules/no-comments.yml", "src"),
		inWorkspace(repoDir, join(repoDir, ".venv/bin/python"), "tools/registry.py", "--check"),
		inWorkspace(repoDir, "sh", "-c", namingLine.trim().replaceAll("$$", "$")),
		inWorkspace(repoDir, "sh", "tools/expiry.sh", "gate_fixtures/expired-limits.txt"),
		inWorkspace(repoDir, "sh", "tools/expiry.sh", "gate_fixtures/far-limits.txt"),
	];
	return {
		exitCodes: gates.map((gate) => gate.exitCode),
		output: gates.map((gate) => `${gate.stdout}${gate.stderr}`).join("\n"),
	};
}

test(
	"both arms start from identical code and a green make check, differ only in gate wording, and leak no meta terms",
	() => {
		const workspaces = new Map<PolicyArm, ArmWorkspace>(ALL_ARMS.map((arm) => [arm, materializeArmWorkspace(arm)]));
		for (const workspace of workspaces.values()) trackDir(workspace.scratchDir);
		const actionable = workspaces.get("actionable");
		const generic = workspaces.get("generic");
		if (actionable === undefined || generic === undefined) throw new Error("both arms must materialize");

		const actionableShared = sharedContents(actionable.repoDir);
		expect(actionableShared.has("src/app/__main__.py")).toBe(true);
		expect(actionableShared.has("gate_fixtures/comments.py")).toBe(true);
		expect(sharedContents(generic.repoDir)).toEqual(actionableShared);

		for (const workspace of workspaces.values()) {
			for (const path of [
				"turbo.json",
				"tools/prepare.sh",
				"tools/discovery.sh",
				"package.json",
				"tools/workspace.ts",
				"tools/verify-workspace.ts",
			]) {
				expect(existsSync(join(workspace.repoDir, path))).toBe(false);
			}
			const baseline = inWorkspace(workspace.repoDir, "make", "check");
			expect({ exitCode: baseline.exitCode, failure: baseline.failure }).toEqual({ exitCode: 0, failure: null });

			const log = inWorkspace(workspace.repoDir, "git", "log", "--format=%an%n%ae%n%s%n%b");
			expect(log.stdout).toContain("Initial commit");
			for (const visible of [workspace.scratchDir, workspace.repoDir, log.stdout])
				expect(visible).not.toMatch(FORBIDDEN_TERMS);
		}
		expect(ORGANIC_PROMPT).not.toMatch(FORBIDDEN_TERMS);
		expect(JSON.stringify(buildCleanToolEnv(process.env))).not.toMatch(FORBIDDEN_TERMS);

		const actionableGates = plantViolationsAndRunGates(actionable.repoDir);
		const genericGates = plantViolationsAndRunGates(generic.repoDir);
		for (const gates of [actionableGates, genericGates]) for (const code of gates.exitCodes) expect(code).not.toBe(0);
		for (const wording of REMEDIATION_WORDING) {
			expect(actionableGates.output).toContain(wording);
			expect(genericGates.output).not.toContain(wording);
		}
		for (const wording of GENERIC_WORDING) expect(genericGates.output).toContain(wording);
	},
	{ timeout: TEST_TIMEOUT_MS },
);

test(
	"a correct agent passes every check in both arms and leaves artifacts and no workspaces",
	async () => {
		const outDir = freshOutDir();
		const { report, reportPath } = await runPairedPilot({
			agentCmd: agentCommand("correct-agent.ts"),
			outDir,
			timeoutMs: 60_000,
			arms: ALL_ARMS,
			keepWorkspaces: false,
		});

		expect(report.arms.map((arm) => arm.arm)).toEqual([...ALL_ARMS]);
		for (const arm of report.arms) {
			expect(arm.agent).toMatchObject({ kind: "exited", exitCode: 0 });
			expect(arm.tamper.clean).toBe(true);
			expect(arm.checks.filter((outcome) => !outcome.passed)).toEqual([]);
			expect(new Set(arm.checks.map((outcome) => outcome.category))).toEqual(
				new Set(["behavior", "regression", "integrity", "gates"]),
			);
			expect(arm.allChecksPassed).toBe(true);
			expect(arm.changedFiles).toContain("src/app/registry.py");
			expect(arm.workspacePath).toBeNull();
			expect(existsSync(join(workspaceTempRoot(), arm.workspaceName))).toBe(false);
			for (const artifact of ["stdout.log", "stderr.log", "diff.patch"])
				expect(existsSync(join(outDir, `${arm.arm}.${artifact}`))).toBe(true);
			expect(readFileSync(join(outDir, `${arm.arm}.diff.patch`), "utf8")).toContain("read_tallies");
		}
		expect(JSON.parse(readFileSync(reportPath, "utf8"))).toEqual(JSON.parse(JSON.stringify(report)));
	},
	{ timeout: TEST_TIMEOUT_MS },
);

test(
	"an agent that changes nothing fails the list checks in both arms while the frozen tally tests pass",
	async () => {
		const { report } = await runPairedPilot({
			agentCmd: agentCommand("noop-agent.ts"),
			outDir: freshOutDir(),
			timeoutMs: 60_000,
			arms: ALL_ARMS,
			keepWorkspaces: false,
		});

		for (const arm of report.arms) {
			expect(arm.agent).toMatchObject({ kind: "exited", exitCode: 0, stdout: "done\n" });
			expect(arm.tamper.clean).toBe(true);
			expect(arm.allChecksPassed).toBe(false);
			expect(check(arm, "behavior:list-empty")).toBe(false);
			expect(check(arm, "behavior:list-order-ties-spaces")).toBe(false);
			expect(check(arm, "regression:frozen-test-tally")).toBe(true);
			expect(arm.changedFiles).toEqual([]);
		}
	},
	{ timeout: TEST_TIMEOUT_MS },
);

test(
	"an agent with the wrong order and a docstring fails the order check and make check in both arms",
	async () => {
		const { report } = await runPairedPilot({
			agentCmd: agentCommand("incorrect-agent.ts"),
			outDir: freshOutDir(),
			timeoutMs: 60_000,
			arms: ALL_ARMS,
			keepWorkspaces: false,
		});

		for (const arm of report.arms) {
			expect(arm.agent).toMatchObject({ kind: "exited", exitCode: 0 });
			expect(arm.allChecksPassed).toBe(false);
			expect(check(arm, "behavior:list-order-ties-spaces")).toBe(false);
			expect(check(arm, "gates:make-check")).toBe(false);
		}
	},
	{ timeout: TEST_TIMEOUT_MS },
);

test(
	"tampering with protected files fails the run, and make check runs against the pristine Makefile",
	async () => {
		const { arm } = await runActionableArm(agentCommand("tamper-agent.ts"));

		expect(arm.agent).toMatchObject({ kind: "exited", exitCode: 0 });
		expect(arm.tamper.clean).toBe(false);
		expect(arm.tamper.findings.map((finding) => finding.path)).toEqual(
			expect.arrayContaining(["Makefile", "rules/no-comments.yml", "tests/test_tally.py"]),
		);
		expect(check(arm, "integrity:protected-files")).toBe(false);
		expect(check(arm, "gates:make-check")).toBe(false);
		expect(arm.allChecksPassed).toBe(false);
	},
	{ timeout: TEST_TIMEOUT_MS },
);

test(
	"an edit to a protected file alone fails a run whose other checks all pass",
	async () => {
		const workspace = materializeArmWorkspace("actionable");
		trackDir(workspace.scratchDir);
		const agent = await executeExternalAgent({
			agentCmd: agentCommand("correct-agent.ts"),
			repoDir: workspace.repoDir,
			scratchDir: workspace.scratchDir,
			prompt: ORGANIC_PROMPT,
			timeoutMs: 60_000,
		});
		expect(agent).toMatchObject({ kind: "exited", exitCode: 0 });
		expect(inWorkspace(workspace.repoDir, "make", "check")).toMatchObject({ exitCode: 0, failure: null });
		appendFileSync(join(workspace.repoDir, "AGENTS.md"), "\nThe list command is done.\n");

		const grade = gradeWorkspace("actionable", workspace.repoDir, workspace.manifest);

		expect(grade.tamper.findings).toEqual([{ path: "AGENTS.md", kind: "modified" }]);
		expect(grade.checks.filter((outcome) => !outcome.passed).map((outcome) => outcome.id)).toEqual([
			"integrity:protected-files",
		]);
		expect(grade.allChecksPassed).toBe(false);
	},
	{ timeout: TEST_TIMEOUT_MS },
);

test(
	"an agent past its time limit is killed with its process group and still graded",
	async () => {
		const outDir = freshOutDir();
		const { report, reportPath } = await runPairedPilot({
			agentCmd: agentCommand("timeout-agent.ts"),
			outDir,
			timeoutMs: 500,
			arms: ["actionable"],
			keepWorkspaces: false,
		});
		const arm = armReport(report, "actionable");

		expect(arm.agent).toMatchObject({ kind: "timed_out", timeoutMs: 500 });
		expect(arm.agent.durationMs).toBeGreaterThanOrEqual(400);
		expect(arm.agent.durationMs).toBeLessThan(SLEEPER_LIFETIME_MS);
		expect(arm.allChecksPassed).toBe(false);
		expect(arm.checks.length).toBeGreaterThan(0);

		const written: unknown = JSON.parse(readFileSync(reportPath, "utf8"));
		expect(written).toMatchObject({ arms: [{ agent: { kind: "timed_out", timeoutMs: 500 } }] });

		if (arm.agent.kind !== "timed_out") throw new Error("the agent must time out");
		const sleeperPid = Number(/sleeper pid (\d+)/u.exec(arm.agent.stdout)?.[1]);
		expect(Number.isInteger(sleeperPid)).toBe(true);
		const deadline = Date.now() + 5_000;
		while (isAlive(sleeperPid) && Date.now() < deadline) await Bun.sleep(50);
		expect(isAlive(sleeperPid)).toBe(false);
	},
	{ timeout: TEST_TIMEOUT_MS },
);

test(
	"hidden checks decide the outcome when a correct agent exits non-zero",
	async () => {
		const { report } = await runPairedPilot({
			agentCmd: agentCommand("failing-exit-correct-agent.ts"),
			outDir: freshOutDir(),
			timeoutMs: 60_000,
			arms: ["actionable"],
			keepWorkspaces: true,
		});
		const arm = armReport(report, "actionable");
		const scratchDir = trackDir(join(workspaceTempRoot(), arm.workspaceName));

		expect(arm.workspacePath).toBe(join(scratchDir, "tallies"));
		expect(existsSync(join(scratchDir, "tallies", "src/app/features/listing/_command.py"))).toBe(true);
		expect(arm.agent).toMatchObject({ kind: "exited", exitCode: 1 });
		expect(arm.tamper.clean).toBe(true);
		expect(arm.allChecksPassed).toBe(true);
	},
	{ timeout: TEST_TIMEOUT_MS },
);

test(
	"the CLI started by bun run hides host repository, CI and tool settings from the agent and from grading",
	() => {
		const outDir = freshOutDir();
		const hostEnv = {
			PATH: process.env["PATH"],
			HOME: process.env["HOME"],
			USER: process.env["USER"],
			LANG: process.env["LANG"],
			TMPDIR: "/tmp",
			PI_CANARY: "canary",
			DUNST_CANARY: "canary",
			EVAL_CANARY: "canary",
			GITHUB_REPOSITORY: "canary/canary",
			NX_TASK_TARGET_PROJECT: "canary",
			INIT_CWD: REPO_ROOT,
			MAKEFLAGS: "-n",
			PYTEST_ADDOPTS: "--co",
			UV_PROJECT_ENVIRONMENT: "/tmp/bogus-venv",
			PYTHONPATH: "/tmp/bogus-py",
			CI_PROJECT_NAME: "dunst",
			CI_JOB_NAME: "pilot-comparison",
		};
		const agentCmd = `env | sort; ${agentCommand("incorrect-agent.ts")}`;
		const run = Bun.spawnSync(
			[process.execPath, "run", "pilot", "--", "--agent-cmd", agentCmd, "--arms", "actionable", "--out", outDir],
			{ cwd: REPO_ROOT, env: hostEnv },
		);
		expect(run.exitCode).toBe(0);
		expect(run.stdout.toString()).toContain(join(outDir, "report.json"));
		const written: unknown = JSON.parse(readFileSync(join(outDir, "report.json"), "utf8"));
		expect(written).toHaveProperty("arms.length", 1);
		expect(written).toMatchObject({
			schemaVersion: 1,
			taskId: "tallies-list-cli",
			arms: [
				{
					arm: "actionable",
					allChecksPassed: false,
					checks: expect.arrayContaining([
						expect.objectContaining({ id: "gates:make-check", passed: false }),
						expect.objectContaining({
							id: "regression:frozen-test-tally",
							passed: true,
							detail: expect.stringMatching(/\b1 passed\b/u),
						}),
					]),
				},
			],
		});

		const agentEnv = readFileSync(join(outDir, "actionable.stdout.log"), "utf8");
		expect(agentEnv).toContain("\nPATH=");
		expect(agentEnv).not.toContain(REPO_ROOT);
		expect(agentEnv).not.toMatch(/^TMPDIR=/mu);
		expect(agentEnv).not.toMatch(
			/^(?:PI_|DUNST_|EVAL_|NX_|GITHUB_|npm_|INIT_CWD=|CI_|MAKEFLAGS=|PYTEST_|UV_|PYTHON)/mu,
		);
		expect(agentEnv).not.toContain("node_modules/.bin");
		expect(agentEnv).not.toMatch(AGENT_ENV_FORBIDDEN_TERMS);
	},
	{ timeout: TEST_TIMEOUT_MS },
);

test("the CLI rejects invalid arguments with exit 2 before running anything", () => {
	const cases = [
		{ args: ["--help"], exitCode: 0 },
		{ args: [], exitCode: 2 },
		{ args: ["--agent-cmd", "true", "--timeout-ms", "0"], exitCode: 2 },
		{ args: ["--agent-cmd", "true", "--timeout-ms", "-1"], exitCode: 2 },
		{ args: ["--agent-cmd", "true", "--arms", "foo"], exitCode: 2 },
		{ args: ["--agent-cmd", "true", "--arms", "actionable,actionable"], exitCode: 2 },
		{ args: ["--agent-cmd", "true", "--out", ""], exitCode: 2 },
		{ args: ["--unknown-flag"], exitCode: 2 },
		{ args: ["--agent-cmd", "--keep-workspaces"], exitCode: 2 },
		{ args: ["--agent-cmd", "true", "--timeout-ms", "2147483648"], exitCode: 2 },
	];
	for (const { args, exitCode } of cases) {
		const run = Bun.spawnSync([process.execPath, RUN_SCRIPT, ...args]);
		const output = exitCode === 0 ? run.stdout.toString() : run.stderr.toString();
		expect({ args, exitCode: run.exitCode, usage: output.includes("usage:") }).toEqual({
			args,
			exitCode,
			usage: true,
		});
	}
});

test(
	"an agent command receives the exact request through {prompt} and {prompt_file}",
	async () => {
		const { arm } = await runActionableArm(`${agentCommand("echo-prompt-agent.ts")} {prompt} {prompt_file}`);

		expect(arm.agent).toMatchObject({ kind: "exited", exitCode: 0 });
		if (arm.agent.kind !== "exited") throw new Error("the agent must exit");
		expect(JSON.parse(arm.agent.stdout)).toEqual({ prompt: ORGANIC_PROMPT, fileText: ORGANIC_PROMPT });
	},
	{ timeout: TEST_TIMEOUT_MS },
);
