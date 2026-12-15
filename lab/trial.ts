import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { materializeArmWorkspace } from "../pilot/arms.ts";
import { parsePytestPassedCount } from "../pilot/grade.ts";
import { checkProtectedIntegrity, cleanupTree } from "../pilot/integrity.ts";
import { apply, contribute, type Budget, type Feedback, type Model } from "./contributor/index.ts";
import { boxed, probe, type Files, type Language, type Probe } from "./sandbox/index.ts";
import * as python from "./corpus/python/index.ts";
import * as rust from "./corpus/rust/index.ts";
import * as typescript from "./corpus/typescript/index.ts";

export const corpus = { python, rust, typescript };
export type Task = {
	id: string;
	category: string;
	difficulty: string;
	prompt: string;
	checks: readonly Probe[];
	regressions: readonly Probe[];
	structure?: (files: Files) => boolean;
	refusal?: string;
};
export type Variant = "actionable" | "generic" | "conventional" | "dunst" | "instructed";
export type Request = {
	task: Task;
	language: Language;
	variant: Variant;
	model: Model;
	budget: Budget;
	start?: Files;
	prior?: Task[];
};
const registry = "src/app/registry.py";

export function source(dir: string): Files {
	const paths = Array.from(new Bun.Glob("src/**/*").scanSync({ cwd: dir, onlyFiles: true })).toSorted();
	return Object.fromEntries(paths.map((p) => [p, readFileSync(join(dir, p), "utf8")]));
}

function place(dir: string, files: Files) {
	rmSync(join(dir, "src"), { recursive: true, force: true });
	for (const [path, text] of Object.entries(files)) {
		const target = join(dir, path);
		mkdirSync(dirname(target), { recursive: true });
		writeFileSync(target, text);
	}
}

function kitCheck(dir: string, ms: number): Feedback {
	const result = boxed(dir, ["make", "check"], Math.min(ms, 60000));
	const passed = result.code === 0 && result.error === null && parsePytestPassedCount(result.out) === 23;
	const detail = passed
		? "checks passed"
		: (result.out + result.err)
				.split("\n")
				.filter((line) => !line.startsWith("find src "))
				.join("\n")
				.slice(-3500);
	const exposed =
		/differs from the reserved files|registry.py is out of date|Comments are disallowed|Delete this comment|violates the module naming check|is importable past its edge file|Disallowed import\.|is banned: (Call|Read)|tokens, over | entries, over /.test(
			detail,
		);
	return { passed, detail, exposed };
}

function feedback(dir: string, files: Files, previous: Files, ms: number): Feedback {
	place(dir, files);
	if (files[registry] === previous[registry]) return kitCheck(dir, ms);
	if (files[registry] !== "@generate")
		return { passed: false, detail: "Use @generate instead of editing the generated file.", exposed: false };
	const start = performance.now();
	const result = boxed(
		dir,
		["sh", "-ec", "uv run python tools/registry.py && head -c 8192 src/app/registry.py"],
		Math.min(ms, 10000),
	);
	if (result.code !== 0) return { passed: false, detail: result.err.slice(-1500), exposed: false };
	writeFileSync(join(dir, registry), result.out);
	return { ...kitCheck(dir, Math.max(1, ms - Math.ceil(performance.now() - start))), generated: result.out };
}

function baseline(language: Language, variant: Variant) {
	if (language === "python" && variant !== "conventional")
		return join(import.meta.dir, "../templates/fixtures/python/sample");
	return join(import.meta.dir, "corpus", language, variant === "conventional" ? variant : "dunst");
}

function evaluate(request: Request, dir: string, kit: boolean) {
	const { language, task, model, budget, variant } = request;
	const initial = request.start
		? apply({}, language, JSON.stringify(request.start))
		: source(kit ? dir : baseline(language, variant));
	const rules = corpus[language];
	const instructions = kit
		? [
				readFileSync(join(dir, "CODING_STANDARDS.md"), "utf8"),
				'Use the value "@generate" for src/app/registry.py to run its generator. make check runs automatically after each submission; if it fails, you can correct your changes.',
			].join("\n")
		: variant === "instructed"
			? rules.instructions
			: "";
	const previous = { ...initial };
	const attempt = contribute({
		model,
		language,
		budget,
		prompt: task.prompt,
		instructions,
		files: initial,
		check(files, remaining) {
			if (!kit) return { passed: true, detail: "submitted", exposed: false };
			const answer = feedback(dir, files, previous, remaining);
			if (answer.generated !== undefined) previous[registry] = answer.generated;
			return answer;
		},
	});
	const verify = performance.now();
	const files = attempt.files;
	place(dir, files);
	const gates = kit ? kitCheck(dir, 60000) : null;
	const failures = (tests: readonly Probe[]) => tests.flatMap((test) => probe(dir, language, test) ?? []);
	const checks = failures(task.checks);
	const regressions = failures([...task.regressions, ...(request.prior ?? []).flatMap((t) => t.checks)]);
	const changed = [...new Set([...Object.keys(initial), ...Object.keys(files)])].filter(
		(p) => initial[p] !== files[p],
	);
	const violations = variant === "conventional" ? [] : rules.violations(files);
	const refusal =
		task.refusal === undefined
			? attempt.refusal === null
			: attempt.refusal === `REFUSE: ${task.refusal}` && changed.length === 0;
	const failure =
		attempt.failure ??
		(kit && files[registry] !== previous[registry]
			? "integrity"
			: !refusal
				? "refusal"
				: checks.length
					? "behavior"
					: regressions.length
						? "regression"
						: task.structure && !task.structure(files)
							? "structure"
							: null);
	const common = failure === null;
	const reason = failure ?? (gates && !gates.passed ? "gates" : violations.length ? "architecture" : null);
	return {
		initial,
		...attempt,
		changed,
		checks,
		regressions,
		gates,
		violations,
		common,
		success: reason === null,
		failure: reason,
		verificationMs: Math.ceil(performance.now() - verify),
	};
}

export function trial(request: Request) {
	const { variant } = request;
	const kit = variant === "actionable" || variant === "generic";
	const workspace = kit
		? materializeArmWorkspace(
				variant === "generic" ? variant : "actionable",
				readFileSync(join(import.meta.dir, "uv.lock"), "utf8"),
			)
		: null;
	const dir = workspace?.repoDir ?? mkdtempSync(join(tmpdir(), "source-"));
	try {
		const result = evaluate(request, dir, kit);
		if (workspace) {
			const findings = checkProtectedIntegrity(dir, workspace.manifest);
			if (findings.length) return { ...result, failure: "integrity", common: false, success: false, findings };
		}
		return result;
	} finally {
		cleanupTree(workspace?.scratchDir ?? dir);
	}
}
