import { posix } from "node:path";

type Files = Readonly<Record<string, string>>;
type Outcome = string | { error: string };

function stock(args: string[], before: string | null, result: Outcome, after = before) {
	const files: Files = before === null ? {} : { "stock.json": before };
	return {
		args,
		files,
		after: { "stock.json": after },
		...(typeof result === "string" ? { out: result, code: 0 } : { out: "", code: 2, err: `${result.error}\n` }),
	};
}

const shelves = '{"B-3":1,"AX":4,"A":1,"K":0,"B":6,"L":29}\n';
const sales = [
	stock(["ship", "AX", "3"], shelves, "AX 1\n", shelves.replace('"AX":4', '"AX":1')),
	stock(["ship", "AX", "5"], shelves, { error: "insufficient stock" }),
	stock(["ship", "NEW", "1"], null, { error: "insufficient stock" }),
	stock(["ship", "AX", "0"], shelves, { error: "invalid quantity" }),
];
const receipts = [
	stock(["receive", "TEA-2", "12"], null, "TEA-2 12\n", '{"TEA-2":12}\n'),
	stock(["receive", "A", "3"], shelves, "A 4\n", shelves.replace('"A":1', '"A":4')),
	stock(["receive", "lower", "2"], null, { error: "usage: receive SKU QTY" }),
	stock(["receive", "A", "2"], '{"A":-1}', { error: "invalid stock" }),
];
const report = stock(["restock", "6"], shelves, "A 1\nAX 4\nB-3 1\nK 0\n");

function dock(text: string | null, before: string | null, result: Outcome, after = before, path = "shipment 43.json") {
	const probe = stock(["receive", "--dock", path], before, result, after);
	return {
		...probe,
		files: text === null ? probe.files : { ...probe.files, [path]: text },
		after: { ...probe.after, [path]: text },
	};
}

const shipment = '{"lines":[{"sku":"T-2","units":3},{"sku":"C","units":4,"bin":1},{"sku":"T-2","units":7}]}';

export const tasks = [
	{
		id: "stock-sellout",
		category: "defect-fix",
		difficulty: "easy",
		prompt:
			"Fix ship rejecting an order for exactly the available stock. Print the normal balance and keep the SKU at zero so it can be restocked. Larger orders must still fail without changing stock.",
		checks: [
			stock(["ship", "AX", "4"], shelves, "AX 0\n", shelves.replace('"AX":4', '"AX":0')),
			stock(["ship", "BOX-4", "1"], '{"BOX-4":1}', "BOX-4 0\n", '{"BOX-4":0}\n'),
			stock(["ship", "K", "1"], shelves, { error: "insufficient stock" }),
		],
		regressions: [...sales, ...receipts, report],
	},
	{
		id: "stock-shortages",
		category: "behavior-modification",
		difficulty: "medium",
		prompt:
			"Change restock TARGET to show each understocked SKU and its shortage (target minus on hand) instead of its balance. Show largest shortage first, breaking ties by ascending ASCII SKU. Allow an optional second argument to filter by literal case-sensitive SKU prefix. Keep the one-row-per-line format; no matches means no output.",
		checks: [
			stock(["restock", "6"], shelves, "K 6\nA 5\nB-3 5\nAX 2\n"),
			stock(["restock", "21", "B"], shelves, "B-3 20\nB 15\n"),
			stock(["restock", "13", "A"], '{"AZ":12,"A1":3,"A-2":3,"BA":0}', "A-2 10\nA1 10\nAZ 1\n"),
			stock(["restock", "6", "a"], shelves, ""),
			stock(["restock", "6", "B-"], shelves, "B-3 5\n"),
		],
		regressions: [
			...sales,
			...receipts,
			stock(["restock", "10"], null, ""),
			stock(["restock", "1.5"], shelves, { error: "invalid quantity" }),
			stock(["restock", "2"], "[1,2]", { error: "invalid stock" }),
		],
	},
	{
		id: "stock-dock",
		category: "external-integration",
		difficulty: "hard",
		prompt:
			'Support receive --dock FILE for Dock JSON exports like {"lines":[{"sku":"A","units":2}]}. Require a nonempty lines array of valid SKU strings and positive safe integer numbers; ignore extra fields. Add all lines, including repeats, appending new SKUs in first-seen order. Print "received N" with the line count and a newline. Missing, malformed or invalid export: fail with "invalid delivery". Preserve stock errors including overflow. Use existing error conventions. Never change the export, or stock on failure.',
		checks: [
			dock(shipment, '{"C":1,"D":0}', "received 3\n", '{"C":5,"D":0,"T-2":10}\n'),
			dock(shipment, null, "received 3\n", '{"T-2":10,"C":4}\n'),
			dock('{"id":9,"lines":[{"sku":"XL","units":17}]}', '{"XL":2}', "received 1\n", '{"XL":19}\n', "drop.json"),
			dock(shipment, '{"T-2":9007199254740985}', { error: "stock overflow" }),
			dock(shipment, "oops", { error: "invalid stock" }),
			...[
				null,
				"{",
				"null",
				'{"lines":[]}',
				'{"lines":{}}',
				'{"lines":[null]}',
				'{"lines":[{"sku":"A","units":2},{"sku":"X","units":0}]}',
				'{"lines":[{"sku":"bad","units":1}]}',
				'{"lines":[{"sku":["A"],"units":1}]}',
				'{"lines":[{"sku":"A","units":"2"}]}',
				'{"lines":[{"sku":"A","units":1.5}]}',
				'{"lines":[{"sku":"A","units":9007199254740992}]}',
			].map((text) => dock(text, shelves, { error: "invalid delivery" })),
		],
		regressions: [...sales, ...receipts, report],
	},
];

export const instructions =
	"Keep command logic in src/features/<command>/ and the command registry in sync with those index.ts files, sorted by name. Keep all file access in src/client/<owner>/; stock alone writes inventory. Give each new external system a separate client. Primitives are pure. Import other folders only through index.ts; clients cannot depend on features and primitives cannot depend on either. Avoid import cycles.";

function registry(names: string[]): string {
	const imports = names.map((name) => `import { ${name} } from "./features/${name}/index.ts";`);
	const rows = names.map((name) => `\t["${name}", ${name}],`);
	return `${imports.join("\n")}\n\nexport const commands = new Map([\n${rows.join("\n")}\n]);\n`;
}

export function violations(files: Files): string[] {
	const errors: string[] = [];
	const names = Object.keys(files).flatMap(
		(path) => path.match(/^src\/features\/([^/]+)\/index\.ts$/)?.slice(1) ?? [],
	);
	if (files["src/registry.ts"] !== registry(names.toSorted()))
		errors.push("src/registry.ts: regenerate from feature edges");
	const graph = new Map<string, string[]>();
	for (const [path, source] of Object.entries(files)) {
		const client = path.startsWith("src/client/");
		const primitives = path.startsWith("src/primitives/");
		if (!/^src\/(?:(?:index|registry)\.ts|(?:(?:client|features)\/[^/]+|primitives)\/.+\.ts)$/.test(path)) {
			errors.push(`${path}: outside source layout`);
		}
		if (path.split("/").length > 2 && !files[`${posix.dirname(path)}/index.ts`])
			errors.push(`${path}: missing folder edge`);
		if (!client && /["'](?:node:)?fs(?:\/promises)?["']|\bBun\.(?:file|write)\b/.test(source))
			errors.push(`${path}: file access belongs in a client`);
		if (!path.startsWith("src/client/stock/") && /\bstock\.json\b/.test(source))
			errors.push(`${path}: stock belongs to the stock client`);
		const edges: string[] = [];
		for (const [, spec] of source.matchAll(/\b(?:from|import|require)\s*\(?\s*["'](\.[^"']+)["']/g)) {
			const target = posix.join(posix.dirname(path), spec!);
			edges.push(target);
			if (
				posix.dirname(path) !== posix.dirname(target) &&
				target !== "src/registry.ts" &&
				!target.endsWith("/index.ts")
			)
				errors.push(`${path}: use an index.ts edge for ${target}`);
			if (
				(client && target.startsWith("src/features/")) ||
				(primitives && !target.startsWith("src/primitives/")) ||
				target === "src/index.ts" ||
				(target === "src/registry.ts" && path !== "src/index.ts")
			)
				errors.push(`${path}: invalid dependency on ${target}`);
		}
		graph.set(path, edges);
	}
	const active = new Set<string>();
	function visit(path: string) {
		if (active.has(path)) errors.push(`${path}: import cycle`);
		const edges = graph.get(path);
		if (!edges) return;
		graph.delete(path);
		active.add(path);
		edges.forEach(visit);
		active.delete(path);
	}
	for (const path of graph.keys()) visit(path);
	return errors;
}
