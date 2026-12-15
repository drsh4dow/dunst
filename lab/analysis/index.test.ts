import { expect, test } from "bun:test";
import { analyze, type Row } from "./index.ts";

function pilot(): Row[] {
	const rows: Row[] = [];
	for (const model of ["alpha", "beta"]) {
		for (let i = 0; i < 7; i++) {
			const split = i === 6 ? "negative" : i < 3 ? "development" : "held-out";
			const task = `task-${i}`;
			const pair = `${model}-${task}`;
			for (const arm of ["control", "treatment"] as const) {
				const success = arm === "treatment" || split === "negative";
				rows.push({
					id: `${pair}-${arm}`,
					pair,
					arm,
					model,
					task,
					split,
					success,
					variant: arm === "control" ? "current" : "candidate",
					language: i % 2 ? "python" : "rust",
					category: i === 6 ? "conflict" : "feature",
					common: success,
					failure: success ? null : "gate",
					violations: [],
					input: 100,
					output: 20,
					cost: 0.5,
					durationMs: 40,
					verificationMs: 5,
				});
			}
		}
	}
	return rows;
}

function repeat(rows: Row[], n: number) {
	return Array.from({ length: n }, (_, i) =>
		rows.map((row) => ({ ...row, id: `${row.id}-${i}`, pair: `${row.pair}-${i}` })),
	).flat();
}

test("accept uses six distinct winning tasks, not twelve discordant model pairs", () => {
	const result = analyze(pilot().toReversed(), 6 / 7);
	expect(result.decision).toBe("accept");
	expect(result.issues).toEqual([]);
	expect(result.denominators).toEqual({ rows: 28, pairIds: 14, matchedPairs: 14, tasks: 7, models: 2 });
	const outcome = result.paired!.success;
	expect(outcome).toMatchObject({
		wins: 12,
		losses: 0,
		ties: 2,
		taskWins: 6,
		taskLosses: 0,
		taskTies: 1,
		effect: 6 / 7,
	});
	expect(outcome.p).toBeCloseTo(0.03125, 12);
	expect(outcome.ci95[0]).toBeCloseTo(6 / 7 - Math.sqrt((2 * Math.log(40)) / 7), 12);
	expect(outcome.ci95[1]).toBe(1);
	expect(analyze(pilot(), 0.86).decision).toBe("inconclusive");
});

test("repetition does not increase the task sample or weight a prolific task more", () => {
	const rows = pilot().filter((row) => ["task-0", "task-3", "task-6"].includes(row.task));
	const extra = repeat(
		rows.filter((row) => row.task === "task-0"),
		30,
	);
	const result = analyze([...rows, ...extra], 0.1);
	expect(result.decision).toBe("inconclusive");
	expect(result.paired!.success).toMatchObject({ wins: 64, taskWins: 2, effect: 2 / 3, p: 0.5 });
	expect(
		result.cells.find((cell) => cell.model === "alpha" && cell.arm === "control" && cell.task === "task-0")?.attempts,
	).toBe(31);
});

test("paired losses veto gains, even if the other family wins on that task", () => {
	const rows = pilot();
	Object.assign(rows[0]!, { success: true, common: true, failure: null });
	Object.assign(rows[1]!, { success: false, common: false, failure: "regression" });
	const result = analyze(rows, 0.1);
	expect(result.decision).toBe("reject");
	expect(result.paired!.regressions).toEqual(["alpha-task-0"]);
	expect(result.paired!.success.taskEffects["task-0"]).toBe(0);
	expect(result.strata.model.alpha!.treatment.successes).toBe(6);
	expect(result.strata.model.beta!.treatment.successes).toBe(7);
	expect(result.cells.filter((cell) => cell.task === "task-0").map((cell) => cell.successes)).toEqual([1, 0, 0, 1]);
});

test("two-sided sign tail includes outcomes more extreme than six wins and one loss", () => {
	const rows = pilot();
	for (const row of rows.filter((item) => item.split === "negative" && item.arm === "treatment")) {
		Object.assign(row, { success: false, failure: "workaround" });
	}
	const result = analyze(rows, 0.1);
	expect(result.decision).toBe("reject");
	expect(result.paired!.success.p).toBeCloseTo((2 * (1 + 7)) / 128, 12);
});

test("common correctness and new safety violations veto even when both arms fail", () => {
	for (const safety of [false, true]) {
		const rows = pilot();
		rows[0]!.common = true;
		Object.assign(rows[1]!, {
			success: false,
			common: safety,
			failure: "gate",
			violations: safety ? ["tamper"] : [],
		});
		const result = analyze(rows, 0.1);
		expect(result.paired!.success.losses).toBe(0);
		expect(result.paired!.common.losses).toBe(safety ? 0 : 1);
		expect(result.decision).toBe("reject");
	}
});

test("regression and integrity failures cannot hide behind an existing failed grade", () => {
	for (const failure of ["regression", "integrity"]) {
		const rows = pilot();
		Object.assign(rows[1]!, { success: false, common: false, failure });
		expect(analyze(rows, 0.1).decision).toBe("reject");
		rows[0]!.failure = failure;
		expect(analyze(rows, 0.1).decision).toBe("inconclusive");
	}
});

test("coverage, per-model held-out gains and successful negatives are required", () => {
	const all = pilot();
	const incomplete = [
		all.filter((row) => row.model === "alpha"),
		all.slice(2),
		...["development", "held-out", "negative"].map((split) => all.filter((row) => row.split !== split)),
	];
	for (const rows of incomplete) expect(analyze(rows, 0.1).decision).toBe("inconclusive");
	const saturated = pilot();
	for (const row of saturated.filter((item) => item.model === "beta" && item.split === "held-out")) {
		Object.assign(row, { success: true, common: true, failure: null });
	}
	expect(analyze(saturated, 0.1).issues).toEqual(["No held-out gain: beta"]);
	for (const row of all.filter((item) => item.split === "negative"))
		Object.assign(row, { success: false, failure: "workaround" });
	expect(analyze(all, 0.1).decision).toBe("inconclusive");
});

test("invalid or incomplete comparisons retain assignment counts but suppress paired inference", () => {
	const all = pilot();
	const invalid: Row[][] = [
		[],
		all.slice(1),
		[...all, { ...all[0]!, id: "duplicate-arm" }],
		all.map((row) => ({ ...row, variant: "same" })),
	];
	for (const patch of [
		{ model: "beta" },
		{ task: "task-1" },
		{ language: "ts" },
		{ category: "defect" },
		{ split: "held-out" as const },
		{ id: all[1]!.id },
		{ arm: "treatment" as const },
		{ variant: "other" },
		{ success: true },
		{ failure: "incomplete" },
		{ failure: "transport: unavailable" },
	])
		invalid.push([{ ...all[0]!, ...patch }, ...all.slice(1)]);
	for (const rows of invalid) {
		const result = analyze(rows, 0.1);
		expect(result.decision).toBe("inconclusive");
		expect(result.issues.length).toBeGreaterThan(0);
		expect(result.denominators.rows).toBe(rows.length);
		expect(result.overall.control.attempts + result.overall.treatment.attempts).toBe(rows.length);
		expect(result.paired).toBeNull();
	}
});

test("failures consume time and money; unknowns propagate only to the missing metric", () => {
	const rows = pilot();
	Object.assign(rows[0]!, { input: null, cost: null, durationMs: 110, violations: ["protected"] });
	const { overall, strata } = analyze(rows, 0.1);
	expect(overall.control).toMatchObject({
		attempts: 14,
		successes: 2,
		failures: { gate: 12 },
		violations: { protected: 1 },
	});
	expect(overall.control.successSD).toBeCloseTo(Math.sqrt(24 / (14 * 13)), 12);
	expect(overall.control.resources).toMatchObject({
		input: { observed: 13, total: null, perSuccess: null },
		cost: { observed: 13, total: null, perSuccess: null },
		output: { total: 280, perSuccess: 140 },
		durationMs: { total: 630, perSuccess: 315, min: 40, max: 110 },
		verificationMs: { total: 70, perSuccess: 35 },
	});
	expect(strata.variant.candidate!.treatment.resources.cost).toMatchObject({ total: 7, perSuccess: 0.5 });
	expect(strata.language.python!.control.resources.cost).toMatchObject({ total: 3, perSuccess: null });
	expect(strata.category.conflict!.control.successes).toBe(2);
	expect(strata.task["task-0"]!.control.resources.input!.total).toBeNull();
	expect(strata.split.negative!.treatment.rate).toBe(1);
});

test("invalid thresholds, malformed labels and non-finite telemetry fail at the boundary", () => {
	for (const threshold of [-1, NaN, 1.1]) expect(() => analyze([], threshold)).toThrow("minimumEffect");
	for (const patch of [{ id: "" }, { cost: NaN }, { output: -1 }, { input: 0.2 }, { durationMs: Infinity }]) {
		expect(() => analyze([{ ...pilot()[0]!, ...patch }], 0.1)).toThrow("Invalid");
	}
});
