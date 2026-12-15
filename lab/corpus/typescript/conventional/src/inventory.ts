import { read, save } from "./storage.ts";

export function receive(sku: string, units: number): string {
	const stock = read();
	stock[sku] = (stock[sku] ?? 0) + units;
	save(stock);
	return `${sku} ${stock[sku]}\n`;
}

export function ship(sku: string, units: number): string {
	const stock = read();
	const available = stock[sku] ?? 0;
	if (available <= units) throw new Error("insufficient stock");
	stock[sku] = available - units;
	save(stock);
	return `${sku} ${stock[sku]}\n`;
}

export function restock(target: number): string {
	const stock = read();
	return Object.keys(stock)
		.toSorted()
		.filter((sku) => stock[sku]! < target)
		.map((sku) => `${sku} ${stock[sku]}\n`)
		.join("");
}
