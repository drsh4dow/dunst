import { receive } from "./features/receive/index.ts";
import { restock } from "./features/restock/index.ts";
import { ship } from "./features/ship/index.ts";

export const commands = new Map([
	["receive", receive],
	["restock", restock],
	["ship", ship],
]);
