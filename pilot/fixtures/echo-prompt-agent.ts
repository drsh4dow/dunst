import { readFileSync } from "node:fs";

const [, , prompt, promptFile] = process.argv;
if (prompt === undefined || promptFile === undefined) throw new Error("usage: echo-prompt-agent.ts <prompt> <file>");
process.stdout.write(JSON.stringify({ prompt, fileText: readFileSync(promptFile, "utf8") }));
