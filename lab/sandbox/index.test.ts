import { afterEach, expect, mock, spyOn, test } from "bun:test";
import childProcess from "node:child_process";
import { boxed, preflight, probe } from "./index.ts";

const spawn = childProcess.spawnSync;
afterEach(() => mock.restore());

function onlyRunLauncher() {
	spyOn(childProcess, "spawnSync").mockImplementation(((file, args, options) => {
		expect(file).toBe("/usr/bin/systemd-run");
		if (!args) throw Error("missing sandbox arguments");
		const start = args.indexOf("--", args.indexOf("/usr/bin/bwrap")) + 1;
		expect(args[start]).toBe("/usr/bin/sh");
		return spawn(args[start]!, args.slice(start + 1), options);
	}) as typeof spawn);
}

function simulateExit(stderr: string, status: number | null = 1) {
	return spyOn(childProcess, "spawnSync").mockReturnValue({
		pid: 1,
		output: [],
		status,
		signal: status === null ? "SIGKILL" : null,
		stdout: "",
		stderr,
	});
}

for (const message of ["Failed to connect to user scope bus", "bwrap: creating new namespace failed"]) {
	test(`${message} aborts even when the expected status and stderr match`, () => {
		const launch = simulateExit(message);
		const check = { args: [], code: 1, out: "", err: message };
		expect(() => [check, check].map((item) => probe("/work", "python", item))).toThrow(message);
		expect(launch).toHaveBeenCalledTimes(1);
	});
}

test("a missing Rust compiler stops before launching the sandbox", () => {
	spyOn(childProcess, "execFileSync").mockImplementation(() => {
		throw Error("rustc not installed");
	});
	const launch = simulateExit("");
	expect(() => preflight(["rust"])).toThrow("rustc not installed");
	expect(launch).not.toHaveBeenCalled();
});

test("an unavailable executable fails setup, not the candidate", () => {
	onlyRunLauncher();
	expect(() => boxed("/work", ["/missing/compiler"], 1000, "/data")).toThrow("missing executable: /missing/compiler");
});

test("a started command owns its exit status and exact output, even if it imitates setup errors", () => {
	onlyRunLauncher();
	for (const code of [0, 1, 126, 127]) {
		const command = [
			"sh",
			"-c",
			'printf "%s" "$1"; printf "bwrap: failed\\n" >&2; exit "$2"',
			"run",
			"-- $()",
			String(code),
		];
		expect(boxed("/work", command, 1000, "/data")).toEqual({
			code,
			out: "-- $()",
			err: "bwrap: failed\n",
			error: null,
		});
	}
});

test("a resource kill after startup remains a measured failure", () => {
	simulateExit("sandbox ready\n", null);
	expect(probe("/work", "python", { args: [], out: "", code: 0 })).toMatchObject({ error: "SIGKILL", code: null });
});

test("a failed known-good program aborts preflight before the next language", () => {
	const launch = simulateExit("sandbox ready\nloader failed");
	expect(() => preflight()).toThrow(/python preflight.*loader failed/);
	expect(launch).toHaveBeenCalledTimes(1);
});

test.if(process.env["DUNST_LIVE_BOX"] === "1")(
	"all study runtimes work inside the real sandbox",
	() => {
		preflight();
	},
	35000,
);
