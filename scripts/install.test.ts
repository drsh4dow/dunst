import { afterEach, beforeEach, expect, test } from "bun:test";
import {
	chmodSync,
	cpSync,
	existsSync,
	linkSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	statSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let scratch: string;
let source: string;
let cache: string;
let app: string;
let first: string;
let second: string;

const read = (path: string) => readFileSync(path, "utf8");
const env = () => ({ PATH: process.env.PATH, HOME: scratch, TMPDIR: scratch, GIT_CONFIG_NOSYSTEM: "1" });
const run = (cwd: string, cmd: string[], input = "") => {
	const result = Bun.spawnSync(cmd, { cwd, env: env(), stdin: Buffer.from(input), stdout: "pipe", stderr: "pipe" });
	return { code: result.exitCode, out: result.stdout.toString(), err: result.stderr.toString() };
};
const ok = (cwd: string, cmd: string[], input = "") => {
	const result = run(cwd, cmd, input);
	expect(result, cmd.join(" ")).toMatchObject({ code: 0 });
	return result.out;
};
const git = (cwd: string, ...args: string[]) => ok(cwd, ["git", ...args]).trim();
const commit = (cwd: string, message: string) => {
	git(cwd, "add", "-A");
	git(cwd, "commit", "-qm", message);
	return git(cwd, "rev-parse", "HEAD");
};
const command = (sha: string) => ["sh", join(source, "scripts/install.sh"), sha, "release cache"];
const install = (sha: string) => {
	const dest = join(cache, sha);
	expect(ok(scratch, command(sha))).toBe(`${dest}\n`);
	return dest;
};
const rejected = (sha: string) => {
	const result = run(scratch, command(sha));
	expect(result.code).not.toBe(0);
	expect(result.out).toBe("");
	expect(result.err).not.toBe("");
};

beforeEach(() => {
	scratch = mkdtempSync(join(tmpdir(), "dunst distribution-"));
	source = join(scratch, "trusted clone");
	app = join(scratch, "app");
	cache = join(scratch, "release cache");
	for (const repo of [app, source]) {
		git(scratch, "init", "-q", repo);
		git(repo, "config", "user.name", "Dunst");
		git(repo, "config", "user.email", "dunst@example.invalid");
	}
	for (const script of ["install.sh", "install.py", "kit.ts", "expiry.sh", "file-size.sh", "markdown.sh", "width.sh", "prepare.sh", "discovery.sh"]) {
		cpSync(join(import.meta.dir, script), join(source, "scripts", script));
	}
	for (const file of ["tools/verify-workspace.ts", "templates/typescript"]) {
		cpSync(join(import.meta.dir, "..", file), join(source, file), { recursive: true });
	}
	const gate = join(source, "scripts/markdown.sh");
	chmodSync(gate, 0o755);
	first = commit(source, "Original kit");
	writeFileSync(gate, read(gate).replace("is markdown outside", "is missing from"));
	const manifest = join(source, "templates/typescript/package.json");
	writeFileSync(manifest, read(manifest).replace('"scripts": {', '"scripts": {"new-task": "echo new",'));
	second = commit(source, "Clarify markdown failures and add a kit command");
});

afterEach(() => rmSync(scratch, { recursive: true, force: true }));

test("a clean non-Pi app adopts, reviews one gate upgrade and reverts it independently of the cache", () => {
	const original = install(first);
	const kit = (snapshot: string) => ok(app, ["bun", join(snapshot, "scripts/kit.ts"), "typescript", app]);
	expect(kit(original)).toContain("copied package.json");
	const config = join(app, "package.json");
	const userConfig = read(config).replace("node tools/workspace.ts check", "bun run my-own-check");
	writeFileSync(config, userConfig);
	const customized = join(app, "tools/width.sh");
	const userScript = `${read(customized)}\necho local\n`;
	writeFileSync(customized, userScript);
	commit(app, `Adopt ${first} with app configuration`);
	ok(app, ["sh", "tools/markdown.sh", "markdown-paths.txt"]);
	writeFileSync(join(app, "draft.md"), "local work\n");
	const diagnostic = () => {
		const result = run(app, ["sh", "tools/markdown.sh", "markdown-paths.txt"]);
		expect(result.code).toBe(1);
		return result.out;
	};
	const before = diagnostic();
	expect(before).toContain("draft.md is markdown outside");
	const next = install(second);
	expect(kit(next)).toContain("kept package.json");
	expect(diagnostic()).toBe(before);
	expect(git(app, "diff")).toBe("");
	const patch = ok(source, ["git", "diff", first, second, "--", "scripts/markdown.sh"]);
	ok(app, ["git", "apply", "--check", "-p2", "--directory=tools"], patch);
	ok(app, ["git", "apply", "-p2", "--directory=tools"], patch);
	git(app, "commit", "-qm", `Take markdown gate from ${second}`, "--", "tools/markdown.sh");
	expect(diagnostic()).toContain("draft.md is missing from");
	expect(install(first)).toBe(original);
	expect(readdirSync(cache).sort()).toEqual([first, second].sort());
	git(app, "revert", "--no-edit", "HEAD");
	rmSync(cache, { recursive: true });
	rmSync(source, { recursive: true });
	expect(diagnostic()).toBe(before);
	expect(read(config)).toBe(userConfig);
	expect(read(customized)).toBe(userScript);
	expect(read(join(app, "draft.md"))).toBe("local work\n");
});

test("only a full local commit is accepted, not a ref, abbreviation, tree, tag object or missing revision", () => {
	git(source, "tag", "-a", "v1", "-m", "release", first);
	for (const revision of ["HEAD", "v1", first.slice(0, 12), "0".repeat(40), git(source, "rev-parse", "HEAD^{tree}"), git(source, "rev-parse", "v1")]) {
		rejected(revision);
	}
	expect(existsSync(cache)).toBe(false);
});

test("concurrent installs publish only the pinned tree, ignoring local edits, replacement refs and the caller's Git repo", async () => {
	const gate = "scripts/markdown.sh";
	const expected = git(source, "show", `${first}:${gate}`);
	git(source, "replace", first, second);
	writeFileSync(join(source, gate), "dirty\n");
	const snapshot = join(cache, first);
	await Promise.all(
		Array.from({ length: 4 }, async () => {
			const child = Bun.spawn(command(first), { cwd: scratch, env: { ...env(), GIT_DIR: join(app, ".git") }, stderr: "pipe" });
			expect(await child.exited).toBe(0);
			expect(await new Response(child.stdout).text()).toBe(`${snapshot}\n`);
		}),
	);
	expect(readdirSync(cache)).toEqual([first]);
	expect(read(join(snapshot, gate)).trim()).toBe(expected);
	expect(existsSync(join(snapshot, ".git"))).toBe(false);
	const installed = statSync(join(snapshot, gate));
	expect(installed.mode & 0o777).toBe(0o755);
	expect(statSync(join(install(first), gate)).ino).toBe(installed.ino);
});

test("reusing a modified, missing, linked or extended tree fails closed without repair", () => {
	const root = install(first);
	const file = join(root, "scripts/kit.ts");
	const original = read(file);
	writeFileSync(file, "local\n");
	rejected(first);
	expect(read(file)).toBe("local\n");
	rmSync(file);
	rejected(first);
	symlinkSync(join(source, "scripts/kit.ts"), file);
	rejected(first);
	rmSync(file);
	linkSync(join(source, "scripts/kit.ts"), file);
	rejected(first);
	rmSync(file);
	writeFileSync(file, original, { mode: 0o755 });
	rejected(first);
	chmodSync(file, 0o644);
	mkdirSync(join(root, ".git"));
	rejected(first);
	rmSync(join(root, ".git"), { recursive: true });
	expect(install(first)).toBe(root);
	renameSync(root, `${root}-moved`);
	symlinkSync(`${root}-moved`, root);
	rejected(first);
	renameSync(cache, `${cache}-moved`);
	symlinkSync(app, cache);
	rejected(first);
	expect(readdirSync(app)).toEqual([".git"]);
});

test("a missing promisor blob cannot trigger even a local fetch or publish a partial release", () => {
	const remote = join(scratch, "remote");
	git(scratch, "clone", "-q", "--no-local", source, remote);
	git(source, "remote", "add", "origin", remote);
	git(source, "config", "remote.origin.promisor", "true");
	const oid = git(source, "rev-parse", `${first}:scripts/kit.ts`);
	rmSync(join(source, ".git/objects", oid.slice(0, 2), oid.slice(2)));
	rejected(first);
	expect(readdirSync(cache)).toEqual([]);
});
