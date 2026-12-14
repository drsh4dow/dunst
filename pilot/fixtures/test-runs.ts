import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { cleanupTree } from "../integrity.ts";
import { runPairedPilot, shellQuote } from "../runner.ts";
import type { ArmReport, PilotReport, PolicyArm } from "../types.ts";

export const TEST_TIMEOUT_MS = 120_000;

const createdDirs: string[] = [];

export function trackDir(dir: string): string {
	createdDirs.push(dir);
	return dir;
}

export function removeTrackedDirs(): void {
	for (const dir of createdDirs.splice(0)) cleanupTree(dir);
}

export function freshOutDir(): string {
	return trackDir(mkdtempSync(join(tmpdir(), "pilot-test-out-")));
}

export function agentCommand(fixture: string): string {
	return `${shellQuote(process.execPath)} ${shellQuote(join(import.meta.dir, fixture))}`;
}

export function armReport(report: PilotReport, arm: PolicyArm): ArmReport {
	const found = report.arms.find((entry) => entry.arm === arm);
	if (found === undefined) throw new Error(`report has no ${arm} arm`);
	return found;
}

export function check(arm: ArmReport, id: string): boolean {
	const found = arm.checks.find((outcome) => outcome.id === id);
	if (found === undefined) throw new Error(`${arm.arm} has no check ${id}`);
	return found.passed;
}

export async function runActionableArm(
	agentCmd: string,
	timeoutMs = 60_000,
): Promise<{ readonly arm: ArmReport; readonly outDir: string }> {
	const outDir = freshOutDir();
	const { report } = await runPairedPilot({
		agentCmd,
		outDir,
		timeoutMs,
		arms: ["actionable"],
		keepWorkspaces: false,
	});
	return { arm: armReport(report, "actionable"), outDir };
}

export function isAlive(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
}
