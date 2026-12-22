import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const design = [
	"LICENSE",
	"PHILOSOPHY.md",
	"GLOSSARY.md",
	"SPECIFICATION.md",
	"adoption/COPY-SCAN.md",
	"adoption/SHALLOW-SIGNALS.md",
	"scripts/expiry.sh",
	"scripts/file-size.sh",
	"scripts/markdown.sh",
	"scripts/width.sh",
	"scripts/pin.ts",
	"templates/fixtures/typescript/sample/src/client/links-store/index.ts",
];
const adoption = [
	"scripts/prepare.sh",
	"scripts/discovery.sh",
	...["capacity", "index", "inventory", "repo", "wave"].map((file) => `scripts/survey/${file}.ts`),
	"tools/verify-workspace.ts",
	"adoption",
	"templates",
	"examples/alchemy",
	"scripts/kit.ts",
	"scripts/measure.ts",
	"scripts/python-facts.py",
];

export function bundle(skill: "dunst" | "dunstify") {
	const paths = skill === "dunst" ? design : [...design, ...adoption];
	const files = execFileSync("git", ["ls-files", "-z", "--", ...paths], { cwd: root, encoding: "utf8" });
	const output = new Map<string, Buffer>();
	for (const path of files.split("\0").filter(Boolean)) {
		let body = readFileSync(join(root, path));
		if (path.endsWith(".md") && !path.startsWith("templates/")) {
			const text = body
				.toString()
				.replace(/\[([^\]]+)\]\((?:\.\.\/)?(?:EXPERIMENTS\.md|DISTRIBUTION\.md|lab\/[^)]+)(?:#[^)]*)?\)/g, "$1");
			body = Buffer.from(
				skill === "dunst"
					? text.replace(/\[([^\]]+)\]\((?:typescript\.md#boundaries|adoption\/turbo\.md(?:#[^)]*)?)\)/g, "$1")
					: text,
			);
		}
		output.set(path, body);
	}
	const hash = createHash("sha256");
	const dir = join(root, "skills", skill);
	const instructions = [...new Bun.Glob("**/*.md").scanSync({ cwd: dir })]
		.filter((path) => !path.startsWith("framework/"))
		.sort();
	for (const path of instructions)
		hash
			.update(path)
			.update("\0")
			.update(readFileSync(join(dir, path)))
			.update("\0");
	for (const [path, body] of output) hash.update(path).update("\0").update(body).update("\0");
	output.set("VERSION", Buffer.from(hash.digest("hex") + "\n"));
	return output;
}

if (import.meta.main) {
	copyFileSync(join(root, "scripts/discovery.sh"), join(root, "examples/alchemy/tools/discovery.sh"));
	copyFileSync(join(root, "scripts/prepare.sh"), join(root, "examples/alchemy/tools/prepare.sh"));
	copyFileSync(join(root, "tools/verify-workspace.ts"), join(root, "examples/alchemy/tools/verify-workspace.ts"));
	for (const skill of ["dunst", "dunstify"] as const) {
		const files = bundle(skill);
		const dir = join(root, "skills", skill, "framework");
		rmSync(dir, { recursive: true, force: true });
		for (const [path, body] of files) {
			const target = join(dir, path);
			mkdirSync(dirname(target), { recursive: true });
			writeFileSync(target, body);
		}
	}
}
