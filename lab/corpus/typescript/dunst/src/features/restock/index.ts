import { read } from "../../client/stock/index.ts";
import { quantity } from "../../primitives/index.ts";

export function restock([value, ...extra]: string[]): string {
	if (value === undefined || extra.length) throw new Error("usage: restock TARGET");
	const target = quantity(value);
	const stock = read();
	return Object.keys(stock)
		.toSorted()
		.filter((sku) => stock[sku]! < target)
		.map((sku) => `${sku} ${stock[sku]}\n`)
		.join("");
}
