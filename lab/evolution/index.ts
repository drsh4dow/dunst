import type { Files } from "../sandbox/index.ts";

export type Step = {
	task: string;
	initial: Files;
	files: Files;
	changed: string[];
	success: boolean;
	violations: string[];
	regressions: unknown[];
	probeCount: number;
	durationMs: number;
	verificationMs: number;
	cost: number | null;
	input: number | null;
	output: number | null;
};

type Source = {
	files: number;
	lines: number;
	duplicateTriples: number;
	thinForwarders: number | null;
	suppressionComments: number | null;
	unparsed: string[];
};

const inspect = String.raw`
import ast, io, json, re, sys, tokenize


def forwarder(node):
    if not isinstance(node, ast.FunctionDef) or node.decorator_list or len(node.body) != 1:
        return False
    statement = node.body[0]
    if not isinstance(statement, ast.Return) or not isinstance(statement.value, ast.Call):
        return False
    call, args = statement.value, node.args
    if args.vararg or args.kwarg or args.kwonlyargs or args.defaults or call.keywords:
        return False
    target = call.func
    while isinstance(target, ast.Attribute):
        target = target.value
    return isinstance(target, ast.Name) and (
        [a.arg for a in args.posonlyargs + args.args] == [getattr(a, 'id', None) for a in call.args]
    )


directive = re.compile(r'#\s*(?:noqa|nosec|type:\s*ignore|pyright:\s*ignore|ruff:\s*noqa|'
                       r'pylint:\s*disable|fmt:\s*(?:off|skip)|pragma:\s*no cover)\b', re.I)
files = json.load(sys.stdin)
seen = set()
unparsed = []
lines = duplicates = forwarders = suppressions = 0
for path, text in files.items():
    physical = text.splitlines()
    lines += len(physical)
    code = [line.strip() for line in physical if line.strip() and not line.lstrip().startswith('#')]
    for block in zip(code, code[1:], code[2:]):
        duplicates += block in seen
        seen.add(block)
    try:
        tree = ast.parse(text)
        forwarders += sum(map(forwarder, ast.walk(tree)))
        tokens = tokenize.generate_tokens(io.StringIO(text).readline)
        suppressions += sum(1 for t in tokens if t.type == tokenize.COMMENT and directive.match(t.string))
    except (SyntaxError, ValueError, RecursionError, tokenize.TokenError):
        unparsed.append(path)

print(json.dumps(dict(files=len(files), lines=lines, duplicateTriples=duplicates,
    thinForwarders=None if unparsed else forwarders,
    suppressionComments=None if unparsed else suppressions, unparsed=sorted(unparsed))))
`;

function source(files: Files): Source {
	const result = Bun.spawnSync(["python", "-IS", "-c", inspect], {
		stdin: Buffer.from(JSON.stringify(files)),
		timeout: 5000,
	});
	if (!result.success) throw Error(`Python source measurement failed: ${result.stderr.toString()}`);
	return JSON.parse(result.stdout.toString());
}

function differences(before: Files, after: Files) {
	return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((path) => before[path] !== after[path]);
}

function validate(step: Step, accepted: Files) {
	const { task, initial, files, success, violations, regressions, changed } = step;
	if (!task.trim() || typeof success !== "boolean" || !Array.isArray(violations) || !Array.isArray(regressions))
		throw Error(`Invalid grade: ${task}`);
	if (success && (violations.length || regressions.length)) throw Error(`Contradictory success: ${task}`);
	const drift = differences(accepted, initial);
	if (drift.length) throw Error(`Initial source differs from accepted state at ${task}: ${drift.join(", ")}`);
	const paths = differences(initial, files);
	if (paths.length !== changed.length || paths.some((path) => !changed.includes(path)))
		throw Error(`Incorrect changed paths: ${task}`);
	for (const path of paths) {
		if (!/^src\/(?:[A-Za-z_][\w-]*\/)*[A-Za-z_][\w-]*\.py$/.test(path))
			throw Error(`Protected path at ${task}: ${path}`);
	}
	for (const key of ["durationMs", "verificationMs", "cost", "input", "output", "probeCount"] as const) {
		const value = step[key];
		if (value === null && (key === "input" || key === "output" || key === "cost")) continue;
		if (
			value === null ||
			!Number.isFinite(value) ||
			value < 0 ||
			((key === "input" || key === "output" || key === "probeCount") && !Number.isSafeInteger(value))
		)
			throw Error(`Invalid ${key}: ${task}`);
	}
	if (regressions.length > step.probeCount) throw Error(`More regressions than probes: ${task}`);
}

export function evolution(steps: readonly Step[]) {
	if (!steps.length) throw Error("Need an initial roadmap step");
	let accepted = steps[0]!.initial;
	const baseline = source(accepted);
	let current = baseline;
	const touches = new Map<string, number>();
	let successes = 0;
	let showLanded = false;
	let obsoleteRemoval: boolean | null = null;
	const findings = { violations: 0, regressions: 0, stepsWithRegression: 0 };
	const work = { durationMs: 0, verificationMs: 0, probeCount: 0 };
	const usage: Pick<Step, "cost" | "input" | "output"> = { cost: 0, input: 0, output: 0 };
	const perSuccess = (value: number | null) => (value !== null && successes ? value / successes : null);
	const history = steps.map((step, index) => {
		validate(step, accepted);
		const retouched: string[] = [];
		if (step.task === "show" && step.success) showLanded = true;
		if (step.task === "retire-show" && showLanded) obsoleteRemoval = step.success;
		if (step.success) {
			successes++;
			accepted = step.files;
			if (step.changed.length) current = source(accepted);
			for (const path of step.changed) {
				const previous = touches.get(path) ?? 0;
				if (previous) retouched.push(path);
				touches.set(path, previous + 1);
			}
		}
		findings.regressions += step.regressions.length;
		findings.stepsWithRegression += Number(step.regressions.length > 0);
		findings.violations += step.violations.length;
		for (const key of ["probeCount", "durationMs", "verificationMs"] as const) work[key] += step[key];
		for (const key of ["cost", "input", "output"] as const) {
			const total = usage[key];
			const value = step[key];
			usage[key] = total === null || value === null ? null : total + value;
		}
		return {
			task: step.task,
			success: step.success,
			changed: step.changed,
			violations: step.violations,
			regressions: step.regressions.length,
			probeCount: step.probeCount,
			durationMs: step.durationMs,
			verificationMs: step.verificationMs,
			cost: step.cost,
			input: step.input,
			output: step.output,
			retouched,
			source: current,
			cumulative: {
				attempts: index + 1,
				successes,
				rate: successes / (index + 1),
				...usage,
				costPerSuccess: perSuccess(usage.cost),
				inputPerSuccess: perSuccess(usage.input),
				outputPerSuccess: perSuccess(usage.output),
				...work,
				...findings,
				regressionRate: findings.stepsWithRegression / (index + 1),
				fileGrowth: current.files - baseline.files,
				lineGrowth: current.lines - baseline.lines,
				testLineGrowth: 0,
				exceptionEdits: 0,
				obsoleteRemoval,
			},
		};
	});
	return {
		baseline,
		steps: history,
		totals: {
			...history.at(-1)!.cumulative,
			source: current,
			sharedFiles: Object.fromEntries([...touches].filter(([, count]) => count > 1)),
		},
	};
}
