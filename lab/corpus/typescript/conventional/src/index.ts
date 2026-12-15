import { receive, restock, ship } from "./inventory.ts";
import { isSku, quantity } from "./validation.ts";

function run([command, first, second, ...extra]: string[]): string {
	switch (command) {
		case "receive":
		case "ship": {
			if (!first || !isSku(first) || second === undefined || extra.length) {
				throw new Error(`usage: ${command} SKU QTY`);
			}
			const units = quantity(second);
			return command === "receive" ? receive(first, units) : ship(first, units);
		}
		case "restock":
			if (first === undefined || second !== undefined) throw new Error("usage: restock TARGET");
			return restock(quantity(first));
		default:
			throw new Error("usage: stock receive|restock|ship");
	}
}

try {
	process.stdout.write(run(process.argv.slice(2)));
} catch (error) {
	console.error(error instanceof Error ? error.message : "stock error");
	process.exitCode = 2;
}
