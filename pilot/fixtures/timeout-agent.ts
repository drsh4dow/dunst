import { stdin } from "node:process";
import { text } from "node:stream/consumers";

await text(stdin);
const sleeper = Bun.spawn(["sh", "-c", 'sleep 30 </dev/null >/dev/null 2>&1 & echo "sleeper pid $!"; wait'], {
	stdout: "inherit",
});
await sleeper.exited;
