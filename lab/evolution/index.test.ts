import { expect, test } from "bun:test";
import { evolution, type Step } from "./index.ts";

const main = "src/app/__main__.py";
const helper = "src/app/extra.py";
const initial = { [main]: "x = 1\n" };
const first: Step = {
	task: "first",
	initial,
	files: { [main]: "x = 2\n", [helper]: "def extra(x):\n    return service.run(x)\n" },
	changed: [main, helper],
	success: true,
	violations: [],
	regressions: [],
	probeCount: 4,
	durationMs: 30,
	verificationMs: 5,
	cost: 0.25,
	input: 100,
	output: 10,
};
const failed: Step = {
	...first,
	task: "failed",
	initial: first.files,
	files: { [main]: "pass  # noqa\n" },
	success: false,
	violations: ["boundary"],
	regressions: [{}, {}],
	probeCount: 8,
};
const last: Step = {
	...first,
	task: "last",
	initial: Object.fromEntries(Object.entries(first.files).toReversed()),
	files: { ...first.files, [main]: "x = 3\ny = 4\n" },
	changed: [main],
	probeCount: 10,
};

test("failed submissions spend budget and incur findings but never land", () => {
	const result = evolution([first, failed, last]);
	expect(result.steps.map((s) => s.cumulative.rate)).toEqual([1, 1 / 2, 2 / 3]);
	expect(result.steps.map((s) => s.cumulative.inputPerSuccess)).toEqual([100, 200, 150]);
	expect(result.steps.map((s) => s.retouched)).toEqual([[], [], [main]]);
	expect(result.steps[1]!.source).toEqual(result.steps[0]!.source);
	expect(result.steps[1]!.violations).toEqual(["boundary"]);
	expect(result.totals).toEqual({
		attempts: 3,
		successes: 2,
		rate: 2 / 3,
		cost: 0.75,
		input: 300,
		output: 30,
		costPerSuccess: 0.375,
		inputPerSuccess: 150,
		outputPerSuccess: 15,
		durationMs: 90,
		verificationMs: 15,
		violations: 1,
		regressions: 2,
		stepsWithRegression: 1,
		regressionRate: 1 / 3,
		probeCount: 22,
		fileGrowth: 1,
		lineGrowth: 3,
		testLineGrowth: 0,
		exceptionEdits: 0,
		obsoleteRemoval: null,
		sharedFiles: { [main]: 2 },
		source: { files: 2, lines: 4, duplicateTriples: 0, thinForwarders: 1, suppressionComments: 0, unparsed: [] },
	});
	expect(JSON.parse(JSON.stringify(result))).toEqual(result);
});

test("retirement measures an actual opportunity, not an absent feature", () => {
	const show = { ...first, task: "show" };
	const retire = { ...last, task: "retire-show" };
	expect(evolution([show, retire]).totals.obsoleteRemoval).toBe(true);
	expect(evolution([show, { ...retire, success: false }]).totals.obsoleteRemoval).toBe(false);
	expect(evolution([first, retire]).totals.obsoleteRemoval).toBeNull();
});

test("a successful refusal counts without touching the source", () => {
	const refusal = { ...first, task: "conflict", initial: first.files, changed: [] };
	const result = evolution([first, refusal]);
	expect(result.totals).toMatchObject({ successes: 2, sharedFiles: {}, source: result.steps[0]!.source });
});

test("reject leaked failed edits, lost accepted edits and mismatched change lists", () => {
	expect(() => evolution([first, failed, { ...last, initial: failed.files }])).toThrow(/accepted state at last/);
	expect(() => evolution([first, { ...last, initial }])).toThrow(/accepted state at last/);
	expect(() => evolution([{ ...first, changed: [main, main] }])).toThrow(/changed paths/);
	for (const path of ["tests/test_tally.py", "src/../tests/test_tally.py", "size-limits.txt"]) {
		expect(() => evolution([{ ...first, files: { ...initial, [path]: "" }, changed: [path] }])).toThrow(
			/Protected path/,
		);
	}
});

test("missing telemetry poisons only its own totals; zero successes has no ratio", () => {
	const result = evolution([
		{ ...failed, cost: null, output: null },
		{ ...last, cost: 0 },
	]);
	expect(result.steps[0]!.cumulative.inputPerSuccess).toBeNull();
	expect(result.totals).toMatchObject({
		cost: null,
		costPerSuccess: null,
		output: null,
		outputPerSuccess: null,
		inputPerSuccess: 200,
	});
	expect(evolution([{ ...first, cost: 0 }]).totals.costPerSuccess).toBe(0);
});

test("snapshot signals include cross-file copies and real comment directives, not calls with transformed arguments", () => {
	const block = "def pair(a, b):\n    return mod.run(a, b)\nvalue = '# noqa'\n";
	const files = {
		[main]: block + "# type: ignore\n",
		[helper]: block + "def swapped(a, b): return mod.run(b, a)\ndef edited(a): return mod.run(a + 1)\n",
	};
	const result = evolution([
		{ ...first, files },
		{ ...first, initial: files, files: initial },
	]);
	expect(result.steps[0]!.source).toMatchObject({ duplicateTriples: 1, thinForwarders: 2, suppressionComments: 1 });
	expect(result.totals.source).toEqual(result.baseline);
	expect(result.totals.obsoleteRemoval).toBeNull();
});

test("unparseable source does not count as zero findings or run the application", () => {
	const files = { [main]: "raise SystemExit(1)\n", [helper]: "def (" };
	expect(evolution([{ ...first, files }]).totals.source).toMatchObject({
		unparsed: [helper],
		thinForwarders: null,
		suppressionComments: null,
	});
});

test("invalid grades, timings, usage and probe counts fail loudly", () => {
	expect(() => evolution([])).toThrow(/initial roadmap/);
	for (const changes of [
		{ violations: ["edge"] },
		{ regressions: [{}] },
		{ probeCount: -1 },
		{ verificationMs: Infinity },
		{ cost: NaN },
		{ input: 1.5 },
	])
		expect(() => evolution([{ ...first, ...changes }])).toThrow(/first/);
});
