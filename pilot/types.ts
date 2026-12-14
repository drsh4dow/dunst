export type PolicyArm = "actionable" | "generic";

export const ALL_ARMS: readonly [PolicyArm, PolicyArm] = ["actionable", "generic"];

export type AgentExecutionResult =
	| {
			readonly kind: "exited";
			readonly exitCode: number;
			readonly signal: string | null;
			readonly durationMs: number;
			readonly stdout: string;
			readonly stderr: string;
	  }
	| {
			readonly kind: "timed_out";
			readonly timeoutMs: number;
			readonly durationMs: number;
			readonly stdout: string;
			readonly stderr: string;
	  }
	| { readonly kind: "spawn_error"; readonly message: string; readonly durationMs: number };

export type CheckCategory = "behavior" | "regression" | "integrity" | "gates";

export type CheckOutcome = {
	readonly id: string;
	readonly category: CheckCategory;
	readonly passed: boolean;
	readonly detail: string;
	readonly durationMs: number;
};

export type TamperFinding = {
	readonly path: string;
	readonly kind: "modified" | "deleted" | "added_in_protected_dir" | "unauthorized_file" | "unreadable";
};

export type ProtectedManifest = {
	readonly fileHashes: Readonly<Record<string, string>>;
	readonly baselineEditablePaths: readonly string[];
	readonly frozenTestTallySource: string;
};

export type RepoChanges = {
	readonly gitStatusShort: string;
	readonly changedFiles: readonly string[];
	readonly diffStat: string;
	readonly diffPatch: string;
};

export type ArmReport = {
	readonly arm: PolicyArm;
	readonly workspaceName: string;
	readonly workspacePath: string | null;
	readonly startedAt: string;
	readonly finishedAt: string;
	readonly totalDurationMs: number;
	readonly agent: AgentExecutionResult;
	readonly tamper: { readonly clean: boolean; readonly findings: readonly TamperFinding[] };
	readonly checks: readonly CheckOutcome[];
	readonly allChecksPassed: boolean;
	readonly gitStatusShort: string;
	readonly changedFiles: readonly string[];
	readonly diffStat: string;
};

export type PilotReport = {
	readonly schemaVersion: 1;
	readonly taskId: "tallies-list-cli";
	readonly prompt: string;
	readonly agentCmd: string;
	readonly timeoutMs: number;
	readonly createdAt: string;
	readonly arms: readonly ArmReport[];
};

export type PilotRunOptions = {
	readonly agentCmd: string;
	readonly outDir: string;
	readonly timeoutMs: number;
	readonly arms: readonly [PolicyArm, ...PolicyArm[]];
	readonly keepWorkspaces: boolean;
};
