import { expect, test } from "bun:test";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const manifest = {
	name: "fixture",
	packageManager: "bun@1.5.0",
	engines: { node: "26.15.1" },
	devDependencies: { turbo: "2.11.14" },
};

function fixture(cwd: string, dir: "scripts" | "tools") {
	mkdirSync(join(cwd, dir));
	copyFileSync(join(import.meta.dir, "prepare.sh"), join(cwd, dir, "prepare.sh"));
	writeFileSync(join(cwd, "package.json"), JSON.stringify(manifest));
	return `${dir}/prepare.sh`;
}

const run = (cwd: string, ...args: string[]) => spawnSync("sh", args, { cwd, encoding: "utf8" });

test("linked worktrees prepare concurrently from the Bun cache and repair only their own dependencies", async () => {
	const base = mkdtempSync(join(tmpdir(), "dunst prepare's "));
	try {
		const other = join(base, "linked");
		const git = (...args: string[]) => execFileSync("git", args, { cwd: base });
		git("init", "-q");
		git("worktree", "add", "--orphan", "-q", "-b", "linked", other);
		const rootScript = fixture(base, "scripts");
		const kitScript = fixture(other, "tools");
		const cold = run(base, rootScript, "--check");
		expect(cold.status).toBe(1);
		expect(cold.stderr).toContain("Bun dependencies");
		expect(existsSync(join(base, "node_modules"))).toBe(false);
		expect(existsSync(join(base, ".dunst"))).toBe(false);
		const prepare = async (cwd: string, script: string) => {
			const child = Bun.spawn(["sh", script, "--offline"], { cwd, stderr: "pipe", stdout: "ignore" });
			const errors = await new Response(child.stderr).text();
			expect(await child.exited, errors).toBe(0);
		};
		await Promise.all([prepare(base, rootScript), prepare(other, kitScript)]);
		const lock = readFileSync(join(base, "bun.lock"), "utf8");
		expect(readFileSync(join(other, "bun.lock"), "utf8")).toBe(lock);
		const warm = run(base, rootScript);
		expect(warm.status, warm.stderr).toBe(0);
		expect(warm.stdout + warm.stderr).not.toContain("bun install");
		const version = `. .dunst/env.sh && bun --version && node --version && turbo --version && echo "$UV_OFFLINE $UV_NO_SYNC $CARGO_NET_OFFLINE $MISE_AUTO_INSTALL"`;
		expect(run(other, "-c", version).stdout.trim()).toBe("1.5.0\nv26.15.1\n2.11.14\n1 1 true false");
		writeFileSync(join(base, "package.json"), JSON.stringify({ ...manifest, scripts: { check: "turbo run check" } }));
		expect(run(base, rootScript, "--check").status).toBe(0);
		const installed = join(base, "node_modules/turbo/package.json");
		writeFileSync(installed, JSON.stringify({ name: "turbo", version: "0.0.0" }));
		expect(run(base, rootScript, "--check").status).toBe(1);
		expect(run(other, kitScript, "--check").status).toBe(0);
		await prepare(base, rootScript);
		expect(run(base, rootScript, "--check").status).toBe(0);
		expect(readFileSync(join(base, "bun.lock"), "utf8")).toBe(lock);
		writeFileSync(join(base, "bun.lock"), `${lock}\n`);
		expect(run(base, rootScript, "--check").status).toBe(1);
		expect(run(other, kitScript, "--check").status).toBe(0);
	} finally {
		rmSync(base, { recursive: true, force: true });
	}
});

test("prepare reselects pinned tools, rejects missing tools and refuses shared mutable directories", () => {
	const base = mkdtempSync(join(tmpdir(), "prepare-path-"));
	try {
		const script = fixture(base, "tools");
		for (const name of ["bun", "node"]) writeFileSync(join(base, name), "#!/bin/sh\necho 0.0.1\n", { mode: 0o755 });
		const select = run(base, "-c", `export PATH="$PWD:$PATH"; sh ${script} --offline && . .dunst/env.sh && node --version && bun --version`);
		expect(select.status, select.stderr).toBe(0);
		expect(select.stdout.trim().endsWith("v26.15.1\n1.5.0")).toBe(true);
		writeFileSync(join(base, "package.json"), JSON.stringify({ ...manifest, engines: { node: "0.0.0" } }));
		const missing = run(base, script, "--check");
		expect(missing.status).toBe(1);
		expect(missing.stderr).toContain("node@0.0.0");
		symlinkSync(join(base, "node_modules"), join(base, ".venv"));
		writeFileSync(join(base, "pyproject.toml"), "");
		const shared = run(base, script, "--offline");
		expect(shared.status).toBe(1);
		expect(shared.stderr).toContain(".venv must be worktree-local");
	} finally {
		rmSync(base, { recursive: true, force: true });
	}
});
