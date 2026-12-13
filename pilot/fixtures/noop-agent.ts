import { stdout } from "node:process";

await Bun.stdin.text();
stdout.write("done\n");
