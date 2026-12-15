import { update } from "../../client/stock/index.ts";
import { isSku, quantity } from "../../primitives/index.ts";

export function ship([sku, value, ...extra]: string[]): string {
	if (!sku || !isSku(sku) || value === undefined || extra.length) throw new Error("usage: ship SKU QTY");
	const units = quantity(value);
	return update((stock) => {
		const available = stock[sku] ?? 0;
		if (available <= units) throw new Error("insufficient stock");
		stock[sku] = available - units;
		return `${sku} ${stock[sku]}\n`;
	});
}
