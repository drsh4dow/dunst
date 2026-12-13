import { runInRepo, writeListFeature } from "./list-feature.ts";

await Bun.stdin.text();
writeListFeature({ order: "highest_count_first", docstring: false, hideEmptyOutput: true });
runInRepo("uv", "run", "ruff", "format", ".");
process.exit(1);
