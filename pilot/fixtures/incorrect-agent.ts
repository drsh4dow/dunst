import { writeListFeature } from "./list-feature.ts";

await Bun.stdin.text();
writeListFeature({ order: "lowest_count_first", docstring: true, hideEmptyOutput: false });
