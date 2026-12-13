import { defineConfig } from "oxlint";

export default defineConfig({
	categories: {
		correctness: "error",
		suspicious: "error",
	},
	options: {
		typeAware: false,
	},
	ignorePatterns: ["templates/**", "scripts/**"],
});
