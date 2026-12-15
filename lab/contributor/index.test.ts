import { expect, test } from "bun:test";
import { apply, contribute } from "./index.ts";

const base = { "src/app.py": "x=1" };
test("only bounded relative source text reaches disk", () => {
	for (const path of [
		"src/../Makefile",
		"/src/file.py",
		"src//app.py",
		"src/a\\b.py",
		"tests/test_tally.py",
		"src/.git/config.py",
		"src/evil.ts",
		"src/./app.py",
		"src/app.py\n",
		`src/${"x".repeat(253)}.py`,
		`src/${"a/".repeat(510)}app.py`,
	]) {
		expect(() => apply(base, "python", JSON.stringify({ [path]: "x" }))).toThrow("protected");
	}
	expect(() => apply(base, "python", JSON.stringify({ "src/app.py": "x".repeat(65537) }))).toThrow("oversize");
	expect(apply(base, "python", '{"src/app.py":null,"src/main.py":"x=2"}')).toEqual({ "src/main.py": "x=2" });
	expect(base["src/app.py"]).toBe("x=1");
});

test("invalid transport, provider drift and a protected edit are not completions", () => {
	for (const [model, text, failure] of [
		["other", "{}", "transport"],
		["id", '{"tests/test.py":""}', "integrity"],
		["id", "not JSON", "format"],
	] as const) {
		const reply = { model, text, cost: null, cached: null, input: null, output: null };
		const result = contribute({
			language: "python",
			model: {
				command: [process.execPath, "-e", `console.log(${JSON.stringify(JSON.stringify(reply))})`],
				id: "id",
				thinking: "off",
			},
			instructions: "",
			prompt: "add a flag",
			files: base,
			budget: { turns: 1, ms: 10000 },
			check: () => {
				throw Error("unexpected check");
			},
		});
		expect(result.failure).toStartWith(failure);
		expect(result.files).toEqual(base);
	}
});
