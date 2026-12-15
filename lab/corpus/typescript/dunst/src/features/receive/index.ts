import { update } from "../../client/stock/index.ts";
import { isSku, quantity } from "../../primitives/index.ts";

export function receive([sku, value, ...extra]: string[]): string {
	if (!sku || !isSku(sku) || value === undefined || extra.length) throw new Error("usage: receive SKU QTY");
	const units = quantity(value);
	return update((stock) => {
		stock[sku] = (stock[sku] ?? 0) + units;
		return `${sku} ${stock[sku]}\n`;
	});
}
