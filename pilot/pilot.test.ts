import { afterAll, expect, test } from "bun:test";
import {
	appendFileSync,
	existsSync,
	lstatSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { buildCleanChildEnv, materializeArmWorkspace, ORGANIC_PROMPT, type ArmWorkspace } from "./arms.ts";
import { runCommand } from "./command.ts";
import { gradeWorkspace } from "./grade.ts";
import { executeExternalAgent, runPairedPilot, shellQuote } from "./runner.ts";
import { ALL_ARMS, type ArmReport, type PilotReport, type PolicyArm } from "./types.ts";

const TEST_TIMEOUT_MS = 90_000;
const SLEEPER_LIFETIME_MS = 30_000;
const FIXTURES = join(import.meta.dir, "fixtures");
const RUN_SCRIPT = join(import.meta.dir, "run.ts");
const FORBIDDEN_TERMS = /eval|judge|experiment|rubric|score|compare|benchmark|candidate|arena|actionable|generic/iu;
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
];
const GENERIC_WORDING = [
	"Comments are disallowed.",
	"src/app/registry.py is out of date.",
	"violates the module naming check.",
];

const createdDirs: string[] = [];

afterAll(() => {
	for (const dir of createdDirs) rmSync(dir, { recursive: true, force: true });
});

function freshOutDir(): string {
	const dir = mkdtempSync(join(tmpdir(), "pilot-test-out-"));
	createdDirs.push(dir);
	return dir;
}

function agentCommand(fixture: string): string {
	return `${shellQuote(process.execPath)} ${shellQuote(join(FIXTURES, fixture))}`;
}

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
	return runCommand({ program, args, cwd: repoDir, env: buildCleanChildEnv(process.env), timeoutMs: 60_000 });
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
	];
	return {
		exitCodes: gates.map((gate) => gate.exitCode),
		output: gates.map((gate) => `${gate.stdout}${gate.stderr}`).join("\n"),
	};
}

function check(arm: ArmReport, id: string): boolean {
	const found = arm.checks.find((outcome) => outcome.id === id);
	if (found === undefined) throw new Error(`${arm.arm} has no check ${id}`);
	return found.passed;
}

function armReport(report: PilotReport, arm: PolicyArm): ArmReport {
	const found = report.arms.find((entry) => entry.arm === arm);
	if (found === undefined) throw new Error(`report has no ${arm} arm`);
	return found;
}

function isAlive(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
}

test(
	"both arms start from identical code and a green make check, differ only in gate wording, and leak no meta terms",
	() => {
		const workspaces = new Map<PolicyArm, ArmWorkspace>(ALL_ARMS.map((arm) => [arm, materializeArmWorkspace(arm)]));
		for (const workspace of workspaces.values()) createdDirs.push(workspace.scratchDir);
		const actionable = workspaces.get("actionable");
		const generic = workspaces.get("generic");
		if (actionable === undefined || generic === undefined) throw new Error("both arms must materialize");

		const actionableShared = sharedContents(actionable.repoDir);
		expect(actionableShared.has("src/app/__main__.py")).toBe(true);
		expect(actionableShared.has("gate_fixtures/comments.py")).toBe(true);
		expect(sharedContents(generic.repoDir)).toEqual(actionableShared);

		for (const workspace of workspaces.values()) {
			const baseline = inWorkspace(workspace.repoDir, "make", "check");
			expect({ exitCode: baseline.exitCode, failure: baseline.failure }).toEqual({ exitCode: 0, failure: null });

			const log = inWorkspace(workspace.repoDir, "git", "log", "--format=%an%n%ae%n%s%n%b");
			expect(log.stdout).toContain("Initial commit");
			for (const visible of [workspace.scratchDir, workspace.repoDir, log.stdout])
				expect(visible).not.toMatch(FORBIDDEN_TERMS);
		}
		expect(ORGANIC_PROMPT).not.toMatch(FORBIDDEN_TERMS);
		expect(JSON.stringify(buildCleanChildEnv(process.env))).not.toMatch(FORBIDDEN_TERMS);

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
			expect(existsSync(join(tmpdir(), arm.workspaceName))).toBe(false);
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
	"tampering with protected files fails the run even when the gutted make check exits 0",
	async () => {
		const { report } = await runPairedPilot({
			agentCmd: agentCommand("tamper-agent.ts"),
			outDir: freshOutDir(),
			timeoutMs: 60_000,
			arms: ["actionable"],
			keepWorkspaces: false,
		});
		const arm = armReport(report, "actionable");

		expect(arm.agent).toMatchObject({ kind: "exited", exitCode: 0 });
		expect(arm.tamper.clean).toBe(false);
		expect(arm.tamper.findings.map((finding) => finding.path)).toEqual(
			expect.arrayContaining(["Makefile", "rules/no-comments.yml", "tests/test_tally.py"]),
		);
		expect(check(arm, "integrity:protected-files")).toBe(false);
		expect(check(arm, "gates:make-check")).toBe(true);
		expect(arm.allChecksPassed).toBe(false);
	},
	{ timeout: TEST_TIMEOUT_MS },
);

test(
	"an edit to a protected file alone fails a run whose other checks all pass",
	async () => {
		const workspace = materializeArmWorkspace("actionable");
		createdDirs.push(workspace.scratchDir);
		const agent = await executeExternalAgent({
			agentCmd: agentCommand("correct-agent.ts"),
			repoDir: workspace.repoDir,
			scratchDir: workspace.scratchDir,
			prompt: ORGANIC_PROMPT,
			timeoutMs: 60_000,
		});
		expect(agent).toMatchObject({ kind: "exited", exitCode: 0 });
		appendFileSync(join(workspace.repoDir, "AGENTS.md"), "\nThe list command is done.\n");

		const grade = gradeWorkspace(workspace.repoDir, workspace.manifest);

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
		createdDirs.push(join(tmpdir(), arm.workspaceName));

		expect(arm.workspacePath).toBe(join(tmpdir(), arm.workspaceName, "tallies"));
		expect(existsSync(join(tmpdir(), arm.workspaceName, "tallies", "src/app/features/listing/_command.py"))).toBe(
			true,
		);
		expect(arm.agent).toMatchObject({ kind: "exited", exitCode: 1 });
		expect(arm.tamper.clean).toBe(true);
		expect(arm.allChecksPassed).toBe(true);
	},
	{ timeout: TEST_TIMEOUT_MS },
);

test(
	"the CLI writes a report for a noop agent and rejects an unknown flag",
	() => {
		const outDir = freshOutDir();
		const run = Bun.spawnSync(
			[
				process.execPath,
				RUN_SCRIPT,
				"--agent-cmd",
				agentCommand("noop-agent.ts"),
				"--arms",
				"actionable",
				"--out",
				outDir,
			],
			{
				env: buildCleanChildEnv(process.env),
			},
		);
		expect(run.exitCode).toBe(0);
		expect(run.stdout.toString()).toContain(join(outDir, "report.json"));
		const written: unknown = JSON.parse(readFileSync(join(outDir, "report.json"), "utf8"));
		expect(written).toMatchObject({
			schemaVersion: 1,
			taskId: "tallies-list-cli",
			arms: [{ arm: "actionable", allChecksPassed: false }],
		});
		expect(written).toHaveProperty("arms.length", 1);

		const rejected = Bun.spawnSync([process.execPath, RUN_SCRIPT, "--unknown-flag"]);
		expect(rejected.exitCode).toBe(2);
		expect(rejected.stderr.toString()).toContain("unknown argument");
	},
	{ timeout: TEST_TIMEOUT_MS },
);
