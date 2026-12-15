import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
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
	let parent = digest(protocol);
	return function once<T>(id: string, run?: () => T): T {
		if (!/^[a-z0-9-]+$/.test(id)) throw Error("invalid run id");
		const dir = join(out, id);
		const record = join(dir, "result.json");
		if (!existsSync(record)) {
			if (existsSync(dir)) throw Error(`ambiguous attempt ${id}; do not automatically retry`);
			if (!run) throw Error(`unstarted assignment: ${id}`);
			mkdirSync(dir);
			const value = run();
			const body = JSON.stringify({ id, parent, value });
			immutable(join(dir, "result.tmp"), body);
			immutable(join(dir, "sha256"), digest(body));
			renameSync(join(dir, "result.tmp"), record);
		}
		const body = readFileSync(record, "utf8");
		const data = JSON.parse(body);
		if (data.id !== id || data.parent !== parent || readFileSync(join(dir, "sha256"), "utf8") !== digest(body))
			throw Error(`invalid record ${id}`);
		parent = digest(body);
		return data.value as T;
	};
}
