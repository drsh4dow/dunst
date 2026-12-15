import { expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const kit = join(import.meta.dir, "kit.ts");

const keptRegistry = (language: string, registry: string) => {
	const repo = mkdtempSync(join(tmpdir(), "kit-"));
	try {
		Bun.spawnSync(["git", "init", "-q"], { cwd: repo });
		mkdirSync(join(repo, dirname(registry)), { recursive: true });
		writeFileSync(join(repo, registry), "the repo's own registry\n");
		const done = Bun.spawnSync(["bun", kit, language, repo], { stderr: "pipe", stdout: "pipe" });
		const lines = done.stdout.toString().split("\n");
		return { code: done.exitCode, kept: lines.filter((line) => line.startsWith(`kept ${registry}`)) };
	} finally {
		rmSync(repo, { force: true, recursive: true });
	}
};

test("a registry the repo already has is kept with the command that writes it", () => {
	expect(keptRegistry("typescript", "src/registry.ts")).toEqual({
		code: 0,
		kept: ["kept src/registry.ts: bun tools/registry.ts writes it"],
	});
	expect(keptRegistry("python", "src/app/registry.py")).toEqual({
		code: 0,
		kept: ["kept src/app/registry.py: uv run python tools/registry.py writes it"],
	});
	expect(keptRegistry("rust", "src/features/mod.rs")).toEqual({
		code: 0,
		kept: ["kept src/features/mod.rs: cargo run --quiet --package xtask --bin registry writes it"],
	});
});

test("initial adoption fills missing keys, keeps conflicting values and JSONC, and never recreates deleted settings on reapplication", () => {
	const repo = mkdtempSync(join(tmpdir(), "kit-"));
	try {
		Bun.spawnSync(["git", "init", "-q"], { cwd: repo });
		const apply = () => {
			const result = Bun.spawnSync(["bun", kit, "typescript", repo]);
			expect(result.exitCode).toBe(0);
			return result.stdout.toString();
		};
		const manifest = join(repo, "package.json");
		const config = join(repo, "tsconfig.json");
		const settings = '{\n // keep this comment\n "compilerOptions": {"types": ["node"]}\n}\n';
		writeFileSync(manifest, '{"name":"demo", "scripts":{"local":"echo ok"}}');
		writeFileSync(config, settings);
		expect(apply()).toContain("merged package.json");
		expect(JSON.parse(readFileSync(manifest, "utf8")).scripts).toMatchObject({ local: "echo ok", check: "node tools/workspace.ts check" });
		expect(readFileSync(config, "utf8")).toBe(settings);
		const reduced = '{"name":"demo"}\n';
		writeFileSync(manifest, reduced);
		rmSync(join(repo, "tools"), { recursive: true });
		expect(apply()).toContain("kept package.json");
		expect(readFileSync(manifest, "utf8")).toBe(reduced);
		const fresh = join(repo, "fresh");
		Bun.spawnSync(["git", "init", "-q", fresh]);
		const conflicting = '{"scripts":{"check":"npm test"}, "trustedDependencies":[]}';
		writeFileSync(join(fresh, "package.json"), conflicting);
		const result = Bun.spawnSync(["bun", kit, "typescript", fresh]);
		expect(result.exitCode).toBe(0);
		expect(result.stdout.toString()).toContain("kept package.json");
		expect(readFileSync(join(fresh, "package.json"), "utf8")).toBe(conflicting);
	} finally {
		rmSync(repo, { force: true, recursive: true });
	}
});

test("unsupported template paths and symlinked destinations are rejected before copying anything", () => {
	const root = mkdtempSync(join(tmpdir(), "kit-"));
	try {
		const repo = join(root, "repo");
		Bun.spawnSync(["git", "init", "-q", repo]);
		const apply = (language: string) => Bun.spawnSync(["bun", kit, language, repo]);
		expect(apply("../scripts").exitCode).toBe(2);
		symlinkSync(root, join(repo, "tools"));
		expect(apply("typescript").exitCode).toBe(2);
		expect(existsSync(join(root, "width.sh"))).toBe(false);
		expect(existsSync(join(repo, "package.json"))).toBe(false);
	} finally {
		rmSync(root, { force: true, recursive: true });
	}
});
