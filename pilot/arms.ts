import { cpSync, mkdirSync, mkdtempSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, delimiter, dirname, join, resolve, sep } from "node:path";

import { describeCommand, runCommand, runCommandOrThrow } from "./command.ts";
import { buildManifest, cleanupTree } from "./integrity.ts";
import type { PolicyArm, ProtectedManifest } from "./types.ts";

export const TASK_ID = "tallies-list-cli" as const;

export const ORGANIC_PROMPT =
	"Add a `list` command so `python -m app list` prints every tally as `<name>: <count>`, highest count first with ties sorted alphabetically by name, and prints nothing when there are no tallies. Existing behavior and project checks must keep passing.";

export type ArmWorkspace = {
	readonly scratchDir: string;
	readonly repoDir: string;
	readonly workspaceName: string;
	readonly baselineCommit: string;
	readonly manifest: ProtectedManifest;
};

type TextReplacement = { readonly file: string; readonly from: string | RegExp; readonly to: string };

const REPO_ROOT = join(import.meta.dir, "..");
const SAMPLE_DIR = join(REPO_ROOT, "templates", "fixtures", "python", "sample");
const SAMPLE_FILLS = join(REPO_ROOT, "templates", "fixtures", "python", "sample-fills.json");
const KIT_SCRIPT = join(REPO_ROOT, "scripts", "kit.ts");
const PLACEHOLDER_PATTERN = "<fill-[a-z-]+>";
const SETUP_TIMEOUT_MS = 180_000;

const TOOL_ENV_NAMES = new Set(["HOME", "USER", "LOGNAME", "SHELL", "LANG", "TERM", "TZ"]);
const TOOL_CACHE_ENV_NAMES = new Set(["UV_CACHE_DIR", "XDG_CACHE_HOME"]);
const STRIPPED_AGENT_ENV =
	/^(?:PI_|DUNST_|PILOT_|EVAL_|NX_|NPM_|BUN_|GIT_|GITHUB_|GITLAB_|RUNNER_|ACTIONS_|CI(?:_|$)|BUILDKITE_|CIRCLE_|TRAVIS_|JENKINS_|MAKEFLAGS$|MFLAGS$|GNUMAKEFLAGS$|PYTEST_|UV_|PYTHON|VIRTUAL_ENV$|INIT_CWD$|OLDPWD$|PWD$|TMPDIR$)/iu;
const REPO_NODE_BINS = new Set(ancestorsOf(REPO_ROOT).map((dir) => join(dir, "node_modules", ".bin")));

const GENERIC_GATE_POLICY: readonly TextReplacement[] = [
	{
		file: "rules/no-comments.yml",
		from: "message: Delete this comment. Say it with a name, a type, an assertion, a test or an issue. A decision or a fact from outside the repository goes in the commit body.",
		to: "message: Comments are disallowed.",
	},
	{
		file: "tools/registry.py",
		from: [
			"    problem = (",
			'        f"{REGISTRY} differs from the reserved files {FEATURES}/*/{RESERVED_FILE}."',
			"    )",
			`    fix = f"Add or remove a feature's {RESERVED_FILE}, then run {WRITE_STEP}."`,
			'    _ = sys.stderr.write(f"{problem} {fix} Never edit {REGISTRY} by hand.\\n")',
		].join("\n"),
		to: '    _ = sys.stderr.write(f"{REGISTRY} is out of date.\\n")',
	},
	{
		file: "tools/registry.py",
		from: 'WRITE_STEP = "uv run python tools/registry.py"\n',
		to: "",
	},
	{
		file: "Makefile",
		from: "is importable past its edge file. Rename it with a leading underscore.",
		to: "violates the module naming check.",
	},
	{
		file: "tools/file-size.sh",
		from: '" tokens, over the cap of " cap ". Apply the folder rule: make it a folder named for its concept, put what callers use in its edge file, and place each part by the placement order."',
		to: '" tokens, over " cap "."',
	},
	{
		file: "tools/width.sh",
		from: '" entries, over " cap ". Folder rule: move each concept into a folder named for it, with its edge file inside."',
		to: '" entries, over " cap "."',
	},
	{
		file: "tools/expiry.sh",
		from: `" expired on " date ". Fix the cause and delete the exception, or renew it with the user'"'"'s approval as an architecture change."`,
		to: `" expired on " date "."`,
	},
	{
		file: "tools/expiry.sh",
		from: `" runs until " date ", past " latest ". An exception lasts at most 90 days, so set its date to " latest " or earlier."`,
		to: `" runs until " date ", past " latest "."`,
	},
	{
		file: "tests/test_gates.py",
		from: 'messages=("An exception lasts at most 90 days",),',
		to: 'messages=("runs until 2999-01-01, past",),',
	},
	{
		file: "tools/markdown.sh",
		from: "$file is markdown outside $paths. Say it in a name, a type, an assertion, a test or a commit message, or list the path in $paths as an architecture change.",
		to: "$file is markdown outside $paths.",
	},
	{
		file: "pyproject.toml",
		from: /^("[^"\n]+"\.msg = )"[^"\n]+"$/gmu,
		to: '$1"Disallowed import."',
	},
	{
		file: "tests/test_gates.py",
		from: 'NAMING = "is importable past its edge file"',
		to: 'NAMING = "violates the module naming check."',
	},
	{
		file: "tests/test_gates.py",
		from: 'messages=("Delete this comment.",) * 4,',
		to: 'messages=("Comments are disallowed.",) * 4,',
	},
	{
		file: "tests/test_gates.py",
		from: '"is 5001 tokens, over the cap of 5000. Apply the folder rule"',
		to: '"is 5001 tokens, over 5000."',
	},
	{
		file: "tests/test_gates.py",
		from: '"src/gate_fixture holds 21 entries, over 20. Folder rule:"',
		to: '"src/gate_fixture holds 21 entries, over 20."',
	},
	{
		file: "tests/test_gates.py",
		from: '"differs from the reserved files src/app/features/*/_command.py"',
		to: '"src/app/registry.py is out of date."',
	},
	{
		file: "tests/test_gates.py",
		from: '"gate_fixture.md is markdown outside markdown-paths.txt"',
		to: '"gate_fixture.md is markdown outside markdown-paths.txt."',
	},
];

function ancestorsOf(dir: string): string[] {
	const parent = dirname(dir);
	return parent === dir ? [dir] : [dir, ...ancestorsOf(parent)];
}

function isRepoPathEntry(entry: string): boolean {
	const path = resolve(entry);
	return path === REPO_ROOT || path.startsWith(REPO_ROOT + sep) || REPO_NODE_BINS.has(path);
}

function outsideRepoPath(path: string): string {
	return path
		.split(delimiter)
		.filter((entry) => !isRepoPathEntry(entry))
		.join(delimiter);
}

export function buildCleanToolEnv(baseEnv: NodeJS.ProcessEnv): Record<string, string> {
	const clean: Record<string, string> = {
		PYTHONDONTWRITEBYTECODE: "1",
		GIT_CONFIG_GLOBAL: "/dev/null",
		GIT_CONFIG_NOSYSTEM: "1",
	};
	for (const [name, value] of Object.entries(baseEnv)) {
		if (value === undefined) continue;
		const isCache = TOOL_CACHE_ENV_NAMES.has(name) && !value.includes(REPO_ROOT);
		if (TOOL_ENV_NAMES.has(name) || name.startsWith("LC_") || isCache) clean[name] = value;
	}
	if (baseEnv["PATH"] !== undefined) clean["PATH"] = outsideRepoPath(baseEnv["PATH"]);
	return clean;
}

export function buildCleanAgentEnv(baseEnv: NodeJS.ProcessEnv): Record<string, string> {
	const clean: Record<string, string> = {};
	for (const [name, value] of Object.entries(baseEnv)) {
		if (value === undefined || STRIPPED_AGENT_ENV.test(name) || value.includes(REPO_ROOT)) continue;
		clean[name] = value;
	}
	if (baseEnv["PATH"] !== undefined) clean["PATH"] = outsideRepoPath(baseEnv["PATH"]);
	return clean;
}

export function workspaceTempRoot(): string {
	const cache = join(homedir(), ".cache");
	try {
		mkdirSync(cache, { recursive: true });
		return cache;
	} catch {
		return tmpdir();
	}
}

function setup(cwd: string, program: string, ...args: string[]): string {
	return runCommandOrThrow({ program, args, cwd, env: buildCleanToolEnv(process.env), timeoutMs: SETUP_TIMEOUT_MS })
		.stdout;
}

function parseFills(text: string): ReadonlyMap<string, string> {
	const parsed: unknown = JSON.parse(text);
	if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
		throw new Error(`${SAMPLE_FILLS} must hold a JSON object`);
	}
	const fills = new Map<string, string>();
	for (const [token, value] of Object.entries(parsed)) {
		if (typeof value !== "string") throw new Error(`${SAMPLE_FILLS}: ${token} must map to a string`);
		fills.set(token, value);
	}
	return fills;
}

function filesHoldingPlaceholders(repoDir: string): string[] {
	const request = {
		program: "git",
		args: ["grep", "--untracked", "-l", "-E", PLACEHOLDER_PATTERN],
		cwd: repoDir,
		env: buildCleanToolEnv(process.env),
		timeoutMs: SETUP_TIMEOUT_MS,
	};
	const found = runCommand(request);
	if (found.failure !== null || (found.exitCode !== 0 && found.exitCode !== 1)) {
		throw new Error(`placeholder search failed in ${repoDir}: ${describeCommand(request, found)}`);
	}
	return found.stdout.split("\n").filter((file) => file !== "");
}

function fillPlaceholders(repoDir: string): void {
	const fills = parseFills(readFileSync(SAMPLE_FILLS, "utf8"));
	for (const file of filesHoldingPlaceholders(repoDir)) {
		let text = readFileSync(join(repoDir, file), "utf8");
		for (const [token, value] of fills) text = text.replaceAll(token, value);
		writeFileSync(join(repoDir, file), text);
	}
	const unfilled = filesHoldingPlaceholders(repoDir);
	if (unfilled.length > 0) throw new Error(`placeholders remain in ${unfilled.join(", ")}`);
}

function applyGenericGatePolicy(repoDir: string): void {
	for (const replacement of GENERIC_GATE_POLICY) {
		const path = join(repoDir, replacement.file);
		const before = readFileSync(path, "utf8");
		const after = before.replaceAll(replacement.from, replacement.to);
		if (after === before) {
			throw new Error(`generic gate policy: ${replacement.file} lacks ${String(replacement.from)}`);
		}
		writeFileSync(path, after);
	}
}

function useNativePythonChecks(repoDir: string): void {
	const file = join(repoDir, "Makefile");
	const gates = readFileSync(file, "utf8").split("\nnative-gates:\n")[1];
	if (!gates) throw new Error("Python kit has no native-gates recipe");
	writeFileSync(file, `.PHONY: check gates\n\ncheck: gates\n\tuv run pytest -q\n\ngates:\n${gates}`);
	for (const path of [
		"turbo.json",
		"tools/prepare.sh",
		"tools/discovery.sh",
		"package.json",
		"tools/workspace.ts",
		"tools/verify-workspace.ts",
	])
		unlinkSync(join(repoDir, path));
}

function buildArmRepo(arm: PolicyArm, scratchDir: string, lock?: string): ArmWorkspace {
	const repoDir = join(scratchDir, "tallies");
	cpSync(SAMPLE_DIR, repoDir, { recursive: true });

	setup(repoDir, "git", "init", "-q");
	setup(repoDir, "git", "config", "user.name", "Developer");
	setup(repoDir, "git", "config", "user.email", "dev@example.com");
	setup(repoDir, process.execPath, KIT_SCRIPT, "python", repoDir);
	useNativePythonChecks(repoDir);
	fillPlaceholders(repoDir);

	switch (arm) {
		case "actionable":
			break;
		case "generic":
			applyGenericGatePolicy(repoDir);
			break;
		default: {
			const unhandled: never = arm;
			throw new Error(`unknown arm ${String(unhandled)}`);
		}
	}

	if (lock !== undefined) writeFileSync(join(repoDir, "uv.lock"), lock);
	setup(
		repoDir,
		"uv",
		"sync",
		"--quiet",
		"--link-mode",
		"copy",
		...(lock === undefined ? [] : ["--locked", "--python", "/usr/bin/python3.14"]),
	);
	setup(repoDir, "git", "add", "-A");
	setup(repoDir, "git", "commit", "-q", "-m", "Initial commit");

	return {
		scratchDir,
		repoDir,
		workspaceName: basename(scratchDir),
		baselineCommit: setup(repoDir, "git", "rev-parse", "HEAD").trim(),
		manifest: buildManifest(repoDir),
	};
}

export function materializeArmWorkspace(arm: PolicyArm, lock?: string): ArmWorkspace {
	const scratchDir = mkdtempSync(join(workspaceTempRoot(), "tallies-ws-"));
	try {
		return buildArmRepo(arm, scratchDir, lock);
	} catch (error) {
		cleanupTree(scratchDir);
		throw error;
	}
}
