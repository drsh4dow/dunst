export function isSku(value: string): boolean {
	return /^[A-Z][A-Z0-9-]{0,15}$/.test(value);
}

export function quantity(value: string): number {
	const units = Number(value);
	if (!/^[1-9][0-9]*$/.test(value) || !Number.isSafeInteger(units)) throw new Error("invalid quantity");
	return units;
}
