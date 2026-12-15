import { commands } from "./registry.ts";

const [name, ...args] = process.argv.slice(2);
try {
	const run = commands.get(name ?? "");
	if (!run) throw new Error("usage: stock receive|restock|ship");
	process.stdout.write(run(args));
} catch (error) {
	console.error(error instanceof Error ? error.message : "stock error");
	process.exitCode = 2;
}
