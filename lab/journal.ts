import { existsSync, linkSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { digest } from "./protocol.ts";

function immutable(path: string, data: string) {
	try {
		writeFileSync(path, data, { flag: "wx", mode: 0o600 });
	} catch (error) {
		if (!existsSync(path)) throw error;
		if (readFileSync(path, "utf8") !== data) throw Error(`incompatible record ${path}`, { cause: error });
	}
}

export function journal(out: string, manifest: object) {
	mkdirSync(out, { recursive: true, mode: 0o700 });
	const protocol = JSON.stringify(manifest);
	immutable(join(out, "protocol.json"), protocol);
	if ("runs" in manifest && Array.isArray(manifest.runs)) {
		const developed = existsSync(join(out, "development.json"));
		let gap = false;
		for (const { id, task } of manifest.runs) {
			const claimed = existsSync(join(out, id)) || existsSync(join(out, `${id}.claim`));
			if (gap && claimed) throw Error(`missing earlier receipt before ${id}`);
			if (!existsSync(join(out, id, "result.json"))) {
				if (developed && task !== "sealed") throw Error(`missing development receipt: ${id}`);
				gap = true;
			}
		}
		if (gap && ["rows.json", "analysis.json", "selection.json"].some((name) => existsSync(join(out, name))))
			throw Error("completed study is missing receipts");
	}
	let parent = digest(protocol);
	return function once<T>(id: string, run?: () => T, abandon?: () => T): T {
		if (!/^[a-z0-9-]+$/.test(id)) throw Error("invalid run id");
		const dir = join(out, id);
		const record = join(dir, "result.json");
		if (!existsSync(record)) {
			const claim = join(out, `${id}.claim`);
			const claimed = existsSync(dir) || existsSync(claim);
			if (claimed && !abandon) throw Error(`ambiguous attempt ${id}; do not automatically retry`);
			if (!claimed && !run) throw Error(`unstarted assignment: ${id}`);
			if (!claimed) writeFileSync(claim, parent, { flag: "wx", mode: 0o600 });
			if (!existsSync(dir)) mkdirSync(dir);
			const value = claimed ? abandon!() : run!();
			const body = JSON.stringify({ id, parent, value });
			const path = join(dir, claimed ? "abandoned.tmp" : "result.tmp");
			immutable(path, body);
			immutable(join(dir, "sha256"), digest(body));
			linkSync(path, record);
			unlinkSync(path);
		}
		const body = readFileSync(record, "utf8");
		const data = JSON.parse(body);
		if (data.id !== id || data.parent !== parent || readFileSync(join(dir, "sha256"), "utf8") !== digest(body))
			throw Error(`invalid record ${id}`);
		parent = digest(body);
		return data.value as T;
	};
}
