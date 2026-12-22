import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { bundle } from "../tools/skills.ts";

const skills = resolve(import.meta.dir, "../skills");

test("the standalone example uses the shared workspace verifier (regenerate with bun run build:skills)", () => {
	const verifier = "tools/verify-workspace.ts";
	expect(readFileSync(join(skills, "../examples/alchemy", verifier))).toEqual(readFileSync(join(skills, "..", verifier)));
});

for (const name of ["dunst", "dunstify"] as const) {
	const dir = join(skills, name);
	test(`${name}: the distributed framework matches its sources (regenerate with bun run build:skills)`, () => {
		const expected = bundle(name);
		const framework = join(dir, "framework");
		const paths = [...new Bun.Glob("**/*").scanSync({ cwd: framework, dot: true, onlyFiles: true })];
		expect(paths.sort()).toEqual([...expected.keys()].sort());
		for (const [path, body] of expected) {
			expect(readFileSync(join(framework, path)).equals(body), path).toBe(true);
		}
	});

	test(`${name}: a single installed directory contains its instructions and local references`, () => {
		const skill = readFileSync(join(dir, "SKILL.md"), "utf8");
		const header = skill.split("---")[1]!;
		expect(header).toContain(`name: ${name}\n`);
		expect(header.includes("disable-model-invocation: true")).toBe(name === "dunstify");
		if (name === "dunstify") {
			for (const workflow of ["create", "migrate", "maintain"]) expect(skill).toContain(`(${workflow}.md)`);
		}
		for (const path of ["PHILOSOPHY.md", "GLOSSARY.md", "SPECIFICATION.md"]) {
			expect(existsSync(join(dir, "framework", path))).toBe(true);
			if (name === "dunst") expect(skill).toContain(`(framework/${path})`);
		}
		for (const path of new Bun.Glob("**/*").scanSync({ cwd: dir, dot: true, onlyFiles: false })) {
			const file = join(dir, path);
			expect(lstatSync(file).isSymbolicLink(), path).toBe(false);
			if (!path.endsWith(".md")) continue;
			const text = readFileSync(file, "utf8");
			for (const [, link] of text.matchAll(/\]\((?!https?:|#)([^)#]+)(?:#[^)]*)?\)/g)) {
				const target = resolve(dirname(file), link!);
				expect(target.startsWith(dir + sep) && existsSync(target), `${path} -> ${link}`).toBe(true);
			}
			if (path.startsWith("framework/")) continue;
			expect(text).not.toMatch(/~\/\.pi\/|codebase-design|\$DUNST\/skills\/|DUNST_SOURCE/);
			for (const [, ref] of text.matchAll(/\$DUNST\/([\w./-]+)/g)) {
				expect(existsSync(join(dir, "framework", ref!)), `${path} -> ${ref}`).toBe(true);
			}
		}
	});
}

test("the standalone dunstify skill installs all three kits from outside the checkout", () => {
	const root = mkdtempSync(join(tmpdir(), "dunstify-only-"));
	try {
		const installed = join(root, ".agents/skills/dunstify");
		cpSync(join(skills, "dunstify"), installed, { recursive: true });
		for (const language of ["typescript", "rust", "python"]) {
			const app = join(root, language);
			execFileSync("git", ["init", "-q", app]);
			execFileSync(process.execPath, [join(installed, "framework/scripts/kit.ts"), language, app], {
				cwd: app,
				env: { HOME: root, PATH: process.env.PATH },
			});
			for (const target of ["AGENTS.md", "tools/width.sh", "tools/markdown.sh", "turbo.json", "tools/prepare.sh", "tools/workspace.ts", "tools/verify-workspace.ts"])
				expect(existsSync(join(app, target))).toBe(true);
		}
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
