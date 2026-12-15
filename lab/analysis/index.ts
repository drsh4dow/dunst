export type Row = {
	id: string;
	pair: string;
	arm: "control" | "treatment";
	variant: string;
	model: string;
	task: string;
	language: string;
	category: string;
	split: "development" | "negative" | "held-out";
	success: boolean;
	common: boolean;
	violations: string[];
	failure: string | null;
	input: number | null;
	output: number | null;
	cost: number | null;
	durationMs: number | null;
	verificationMs: number | null;
};

type Pair = { control: Row; treatment: Row };
const resources = ["durationMs", "verificationMs", "input", "output", "cost"] as const;
const splits = ["development", "negative", "held-out"] as const;

function label(value: string) {
	return typeof value === "string" && value.trim() === value && value.length > 0;
}

function validate(row: Row) {
	if (
		![row.id, row.pair, row.model, row.task, row.category, row.language, row.variant].every(label) ||
		!splits.includes(row.split) ||
		(row.arm !== "control" && row.arm !== "treatment") ||
		typeof row.common !== "boolean" ||
		typeof row.success !== "boolean" ||
		!Array.isArray(row.violations) ||
		!row.violations.every(label) ||
		!(row.failure === null || (typeof row.failure === "string" && row.failure.trim()))
	)
		throw new Error(`Invalid assignment or grade: ${row.id}`);
	for (const key of resources) {
		const value = row[key];
		if (value === null && (row.failure === "incomplete" || (key !== "durationMs" && key !== "verificationMs")))
			continue;
		if (
			value === null ||
			!Number.isFinite(value) ||
			value < 0 ||
			((key === "input" || key === "output") && !Number.isSafeInteger(value))
		) {
			throw new Error(`Invalid ${key}: ${row.id}`);
		}
	}
}

function counts(values: string[]) {
	return Object.fromEntries(
		Array.from(
			Map.groupBy(values, (value) => value),
			([key, group]) => [key, group.length],
		),
	);
}

function summary(rows: Row[]) {
	const attempts = rows.length;
	const successes = rows.filter((row) => row.success).length;
	const common = rows.filter((row) => row.common).length;
	const rate = attempts ? successes / attempts : null;
	return {
		attempts,
		successes,
		rate,
		common,
		commonRate: attempts ? common / attempts : null,
		successSD: attempts > 1 ? Math.sqrt((successes * (attempts - successes)) / (attempts * (attempts - 1))) : null,
		failures: counts(rows.filter((row) => !row.success).map((row) => row.failure ?? "unspecified")),
		violations: counts(rows.flatMap((row) => row.violations)),
		resources: Object.fromEntries(
			resources.map((key) => {
				const values = rows.map((row) => row[key]).filter((value) => value !== null);
				const complete = attempts > 0 && attempts === values.length;
				const total = complete ? values.reduce((sum, value) => sum + value, 0) : null;
				return [
					key,
					{
						observed: values.length,
						total,
						perSuccess: total !== null && successes ? total / successes : null,
						min: complete ? Math.min(...values) : null,
						max: complete ? Math.max(...values) : null,
					},
				];
			}),
		),
	};
}

function arms(rows: readonly Row[]) {
	return {
		control: summary(rows.filter((row) => row.arm === "control")),
		treatment: summary(rows.filter((row) => row.arm === "treatment")),
	};
}

function signTest(wins: number, losses: number) {
	const n = wins + losses;
	let logProbability = -n * Math.LN2;
	let tail = Math.exp(logProbability);
	for (let i = 1; i <= Math.min(wins, losses); i++) {
		logProbability += Math.log((n - i + 1) / i);
		tail += Math.exp(logProbability);
	}
	return Math.min(1, 2 * tail);
}

function pairedOutcome(pairs: Pair[], outcome: "success" | "common") {
	const difference = ({ control, treatment }: Pair) => Number(treatment[outcome]) - Number(control[outcome]);
	const wins = pairs.filter((pair) => difference(pair) > 0).length;
	const losses = pairs.filter((pair) => difference(pair) < 0).length;
	const tasks = Map.groupBy(pairs, (pair) => pair.control.task);
	const taskEffects = Object.fromEntries(
		Array.from(tasks, ([task, group]) => [
			task,
			group.reduce((sum, pair) => sum + difference(pair), 0) / group.length,
		]),
	);
	const effects = Object.values(taskEffects);
	const taskWins = effects.filter((value) => value > 0).length;
	const taskLosses = effects.filter((value) => value < 0).length;
	const effect = effects.reduce((sum, value) => sum + value, 0) / tasks.size;
	const radius = Math.sqrt((2 * Math.log(40)) / tasks.size);
	return {
		wins,
		losses,
		ties: pairs.length - wins - losses,
		taskEffects,
		taskWins,
		taskLosses,
		taskTies: tasks.size - taskWins - taskLosses,
		effect,
		ci95: [Math.max(-1, effect - radius), Math.min(1, effect + radius)],
		p: signTest(taskWins, taskLosses),
	};
}

function safetyFailure(row: Row) {
	return row.failure === "integrity" || row.failure === "regression";
}

function match(rows: readonly Row[]) {
	const issues: string[] = [];
	const ids = new Set<string>();
	for (const row of rows) {
		if (ids.has(row.id)) issues.push(`Duplicate assignment: ${row.id}`);
		ids.add(row.id);
		if (row.failure && /^(incomplete|transport)(:|$)/u.test(row.failure))
			issues.push(`Incomplete assignment: ${row.id}`);
		if (row.success && (!row.common || row.violations.length || row.failure !== null)) {
			issues.push(`Contradictory success: ${row.id}`);
		}
	}
	const pairs: Pair[] = [];
	const groups = Map.groupBy(rows, (row) => row.pair);
	for (const [id, group] of groups) {
		const control = group.find((row) => row.arm === "control");
		const treatment = group.find((row) => row.arm === "treatment");
		if (
			group.length !== 2 ||
			!control ||
			!treatment ||
			control.variant === treatment.variant ||
			control.model !== treatment.model ||
			control.task !== treatment.task ||
			control.category !== treatment.category ||
			control.language !== treatment.language ||
			control.split !== treatment.split
		) {
			issues.push(`Missing, duplicate or mismatched arms: ${id}`);
		} else {
			pairs.push({ control, treatment });
		}
	}
	const tasks = Map.groupBy(rows, (row) => row.task);
	const models = Map.groupBy(rows, (row) => row.model);
	for (const [task, group] of tasks) {
		for (const field of ["language", "category", "split"] as const) {
			if (new Set(group.map((row) => row[field])).size !== 1) issues.push(`Inconsistent ${field}: ${task}`);
		}
	}
	for (const [arm, group] of Map.groupBy(rows, (row) => row.arm)) {
		if (new Set(group.map((row) => row.variant)).size !== 1) issues.push(`Mixed variants: ${arm}`);
	}
	const denominators = {
		rows: rows.length,
		pairIds: groups.size,
		matchedPairs: pairs.length,
		tasks: tasks.size,
		models: models.size,
	};
	if (!rows.length) issues.push("No assignments");
	return { issues, pairs, tasks, models, denominators };
}

function compare(rows: readonly Row[], minimumEffect: number) {
	const { issues, pairs, tasks, models, denominators } = match(rows);
	if (issues.length) return { denominators, issues, paired: null, decision: "inconclusive" as const };
	const regressions = pairs
		.filter(
			({ control, treatment }) =>
				(control.success && !treatment.success) ||
				(control.common && !treatment.common) ||
				(safetyFailure(treatment) && treatment.failure !== control.failure) ||
				treatment.violations.some((code) => !control.violations.includes(code)),
		)
		.map((pair) => pair.control.pair);
	const paired = { success: pairedOutcome(pairs, "success"), common: pairedOutcome(pairs, "common"), regressions };
	if (models.size < 2) issues.push("Need two model families");
	for (const split of splits) {
		if (!rows.some((row) => row.split === split)) issues.push(`Missing split: ${split}`);
	}
	for (const [task, group] of tasks) {
		const sizes = Array.from(Map.groupBy(group, (row) => row.model).values(), (cell) => cell.length);
		if (sizes.length !== models.size || new Set(sizes).size !== 1)
			issues.push(`Incomplete or unbalanced models: ${task}`);
	}
	if (issues.length) return { denominators, issues, paired, decision: "inconclusive" as const };
	if (regressions.length) {
		issues.push("Paired correctness or safety regression");
		return { denominators, issues, paired, decision: "reject" as const };
	}
	if (
		pairs.some(
			({ treatment }) =>
				safetyFailure(treatment) ||
				treatment.violations.length ||
				(treatment.split === "negative" && !treatment.success),
		)
	) {
		issues.push("Treatment safety or negative tasks not cleared");
	}
	for (const [model, group] of Map.groupBy(pairs, (pair) => pair.control.model)) {
		for (const split of ["development", "held-out"] as const) {
			if (
				!group.some(({ control, treatment }) => control.split === split && !control.success && treatment.success)
			) {
				issues.push(`No ${split} gain: ${model}`);
			}
		}
	}
	if (paired.success.p > 0.05) issues.push("Task sign test p > 0.05");
	if (paired.success.effect < minimumEffect) issues.push("Below minimum effect");
	const decision = issues.length ? ("inconclusive" as const) : ("accept" as const);
	return { denominators, issues, paired, decision };
}

export function analyze(rows: readonly Row[], minimumEffect: number) {
	if (!Number.isFinite(minimumEffect) || minimumEffect < 0 || minimumEffect > 1) {
		throw new RangeError("minimumEffect must be a risk difference in [0, 1]");
	}
	return { ...describe(rows), minimumEffect, ...compare(rows, minimumEffect) };
}

export function architecture(rows: readonly Row[]) {
	const totals = describe(rows);
	const { issues, pairs, denominators } = match(rows);
	return { ...totals, issues, denominators, common: issues.length ? null : pairedOutcome(pairs, "common") };
}

export function describe(rows: readonly Row[]) {
	rows.forEach(validate);
	const strata = (field: "model" | "language" | "category" | "variant" | "task" | "split") =>
		Object.fromEntries(
			Array.from(
				Map.groupBy(rows, (row) => row[field]),
				([key, group]) => [key, arms(group)],
			),
		);
	const cells = Array.from(
		Map.groupBy(rows, ({ arm, variant, model, language, category, task, split }) =>
			JSON.stringify([arm, variant, model, language, category, task, split]),
		),
		([, group]) => {
			const { arm, variant, model, language, category, task, split } = group[0]!;
			return { arm, variant, model, language, category, task, split, ...summary(group) };
		},
	);
	return {
		overall: arms(rows),
		strata: {
			model: strata("model"),
			language: strata("language"),
			category: strata("category"),
			variant: strata("variant"),
			task: strata("task"),
			split: strata("split"),
		},
		cells,
	};
}
