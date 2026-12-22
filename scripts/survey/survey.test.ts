import { expect, test } from "bun:test";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { limits } from "./capacity.ts";

test("reader and heavy waves leave room for the user and charge all nested threads", () => {
	const memory = 32 * 2 ** 30;
	expect(limits({ cpu: 16, memory, threads: 2 })).toMatchObject({ readers: 6, heavy: 2 });
	expect(limits({ cpu: 4, memory, threads: 2 })).toMatchObject({ readers: 3, heavy: 1 });
	expect(limits({ cpu: 4, memory, threads: 4 })).toMatchObject({ readers: 3, heavy: 0 });
	expect(limits({ cpu: 4, memory: 2 ** 31, threads: 1 })).toMatchObject({ readers: 2, heavy: 0 });
	expect(limits({ cpu: 1, memory, threads: 1 })).toMatchObject({ readers: 0, heavy: 0 });
});

test("a large queue drains in bounded waves and never reschedules completed inventory", () => {
	const dir = mkdtempSync(join(tmpdir(), "dunst-wave-"));
	try {
		const queue = join(dir, "queue.tsv");
		const choose = (items: string[]) => {
			writeFileSync(queue, ["id\tclass\tstate", ...items, ""].join("\n"));
			return spawnSync(process.execPath, [join(import.meta.dir, "index.ts"), "wave", queue, "2"], {
				encoding: "utf8",
			});
		};
		const jobs = Array.from({ length: 250 }, (_, i) => `unit-${i}\treaders\tpending`);
		jobs.push(
			"verified\treaders\tverified",
			"done\treaders\tcompleted",
			"blocked\treaders\tblocked",
			"check\theavy\tpending",
		);
		const first = choose(jobs);
		expect(first.status).toBe(0);
		const wave = JSON.parse(first.stdout);
		expect(wave.start).toEqual(jobs.slice(0, wave.limits.readers).map((row) => row.split("\t")[0]));
		expect(wave.queued + wave.start.length).toBe(251);
		expect(JSON.parse(choose(["a\theavy\tactive", ...jobs]).stdout).start).not.toContain("unit-0");
		expect(choose(["a\theavy\tactive", "b\treaders\tactive"]).status).not.toBe(0);
		expect(choose([...jobs, "unit-0\treaders\tpending"]).status).not.toBe(0);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("the bundled CLI resumes verified work only at the recorded clean tip and framework", () => {
	const dir = mkdtempSync(join(tmpdir(), "dunst-survey-"));
	try {
		const repo = join(dir, "repo");
		const state = join(dir, "state");
		const cli = join(dir, "scripts/survey/index.ts");
		const version = "a".repeat(64);
		mkdirSync(join(repo, "src"), { recursive: true });
		mkdirSync(state);
		writeFileSync(join(dir, "VERSION"), version);
		for (const file of ["measure.ts", "survey"])
			cpSync(join(import.meta.dir, "..", file), join(dir, "scripts", file), { recursive: true });
		const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
		const git = (...args: string[]) =>
			execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.com", ...args], {
				cwd: repo,
				env,
				encoding: "utf8",
			}).trim();
		const run = (...args: string[]) => spawnSync(process.execPath, args, { env, encoding: "utf8" });
		const resume = () => run(cli, "resume", repo, state);
		expect(run(cli, "capacity", "0").status).not.toBe(0);
		expect(JSON.parse(run(cli, "capacity", "3").stdout)).toMatchObject({ threads: 3 });
		git("init", "-q");
		writeFileSync(join(repo, "src/unit.ts"), "export const id = 1;\n");
		git("add", ".");
		git("commit", "-qm", "survey");
		const survey = git("rev-parse", "HEAD");
		const measure = (check: string) => run(join(dir, "scripts/measure.ts"), repo, "--run", "true", "--run", check);
		const before = measure("true");
		const failed = measure("exit 3");
		expect(before.status).toBe(0);
		expect(failed.status).toBe(1);
		git("commit", "--allow-empty", "-qm", "fold");
		const facts = `Migration phase: Move
Migration commit: ${git("rev-parse", "HEAD")}
Migration framework: ${version}
Migration survey: ${survey}
Migration pins: passing
Migration check: failed
Migration baseline: 17
Migration active: 0
Migration slots: 2
Migration modules: 1
Migration places: 4
`;
		const record = (file: string, body: string) => writeFileSync(join(state, file), body);
		record("facts.md", facts);
		record("before.json", failed.stdout);
		const header = "id\tstate\tbranch\n";
		record("modules.tsv", header + "unit\tverified\tcut\n");
		const places = header + "a\tverified\ta\nb\tcompleted\tb\nc\tblocked\t-\nd\tpending\t-\n";
		record("places.tsv", places);
		expect(resume().stderr).toContain("before.json");
		record("before.json", before.stdout);
		const result = resume();
		expect(result.status).toBe(0);
		expect(JSON.parse(result.stdout)).toMatchObject({
			phase: "Move",
			check: "failed",
			pins: "passing",
			baseline: 17,
			modules: { verified: 1, remaining: [] },
			places: { verified: 1, completed: 1, pending: 1, blocked: 1, remaining: ["b", "c", "d"] },
		});
		record("places.tsv", places.replace("pending", "active"));
		expect(JSON.parse(run(cli, "status", repo, state).stdout)).toMatchObject({ places: { active: 1 } });
		expect(resume().status).not.toBe(0);
		record("places.tsv", header);
		expect(resume().stderr).toContain("Expected 4 records");
		record("places.tsv", places);
		writeFileSync(join(dir, "VERSION"), "b".repeat(64));
		expect(resume().stderr).toContain("VERSION drift");
		writeFileSync(join(dir, "VERSION"), version);
		writeFileSync(join(repo, "dirty"), "changed");
		expect(resume().stderr).toContain("Repository drift");
		git("add", ".");
		git("commit", "-qm", "drift");
		expect(resume().stderr).toContain("Repository drift");
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
