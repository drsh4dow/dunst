import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { isSku } from "../../primitives/index.ts";

type Stock = Record<string, number>;
const path = "stock.json";

function isStock(value: unknown): value is Stock {
	return (
		typeof value === "object" &&
		value !== null &&
		!Array.isArray(value) &&
		Object.entries(value).every(([sku, units]) => isSku(sku) && Number.isSafeInteger(units) && units >= 0)
	);
}

export function read(): Stock {
	if (!existsSync(path)) return {};
	const text = readFileSync(path, "utf8");
	try {
		const stock: unknown = JSON.parse(text);
		if (isStock(stock)) return stock;
	} catch {}
	throw new Error("invalid stock");
}

export function update(change: (stock: Stock) => string): string {
	const stock = read();
	const result = change(stock);
	if (!isStock(stock)) throw new Error("stock overflow");
	writeFileSync(`${path}.tmp`, JSON.stringify(stock) + "\n");
	renameSync(`${path}.tmp`, path);
	return result;
}
