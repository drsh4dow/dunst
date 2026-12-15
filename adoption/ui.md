# UI

## Recommended stack

**New app:** for the [TypeScript kit](typescript.md), consider shadcn/ui on UI SDK, `cn` for class merging and [`@shadcn/lint`](#lint-plugin). This stack is optional. Examples use React, Vite, `cn` 0.5.2 and the UI SDK beta (`@ui-sdk/core` and `@ui-sdk/react` 0.1.0-beta.24).

Use your package runner (`npx`, `bunx` or `pnpm dlx`):

```sh
npx shadcn@4.24.1 init --base ui-sdk --template vite --name my-app --preset nova --no-monorepo
```

Choose `next`, `start`, `vite`, `react-router`, `laravel` or `astro` for `--template`. Keep `--preset` and `--no-monorepo` for unattended runs. Otherwise the CLI can prompt, then exit 0 without creating anything. Verify it wrote `components.json`, `src/components/ui/button.tsx` and `src/lib/utils.ts`. The helper already re-exports `cn` from `cn`.

**Existing app:** keep the component library and its base to preserve what users see.

- **Tailwind v3:** keep `tailwind-merge`. `cn` supports v4 only.
- **Tailwind v4:** include `@shadcn/lint` findings in the [baseline](gates.md#the-baseline). Consider class merging separately. `npx shadcn@4.24.1 migrate cn` replaces `clsx` and `tailwind-merge` with `cn` and rewrites the helper to `export { cn } from "cn"`. Compare merged classes before committing that change on its own.

## Lint plugin

`@shadcn/lint` checks Tailwind classes against components and theme. It requires Tailwind v4, Node 20.19+ and either oxlint 1.80+ or ESLint 9.30+. These examples use plugin 0.2.5, oxlint 1.96.0 and ESLint 10.16.0.

Merge these settings into the [existing config](../templates/typescript/oxlint.config.ts), preserving plugins, rules and overrides. Review the narrowing and component overrides under the [ledger policy](../SPECIFICATION.md#lint-ceiling-and-ledger):

```ts
import { defineConfig } from "oxlint";

export default defineConfig({
	jsPlugins: ["@shadcn/lint"],
	rules: {
		"shadcn/no-restyle": ["error", { allow: ["layout"] }],
		"shadcn/no-raw-colors": "error",
		"shadcn/no-arbitrary-values": "error",
		"shadcn/no-inline-styles": "error",
		"shadcn/no-unknown-classes": "error",
		"shadcn/require-static-classes": "error",
	},
	overrides: [
		{
			files: ["src/components/ui/**"],
			rules: {
				"shadcn/no-restyle": "off",
				"shadcn/no-arbitrary-values": "off",
				"shadcn/require-static-classes": "off",
			},
		},
	],
});
```

- `allow: ["layout"]` lets pages set margin and width on components. Bare `"error"` rejects every class on a component.
- Match the override to the `ui` alias in `components.json`, where components style themselves. This is the plugin's suggested setup, not an approved [exception](../SPECIFICATION.md#exceptions-and-suppressions). Without it, the generated `button.tsx` fails `no-arbitrary-values` six times.
- Check the suggested fix in each message, e.g. `"p-[13px]" hardcodes an off-token value. Use "p-3.25" instead`.

For ESLint flat config, use the same rules and override with `import { plugin as shadcn } from "@shadcn/lint"` and `plugins: { shadcn }`. Use ESLint with `vue-eslint-parser` or `svelte-eslint-parser` for templates: oxlint reads only the script blocks of `.vue` and `.svelte` files.

## UI properties

For the [optional CI gate](../SPECIFICATION.md#core-and-optional-gates), [Bombadil](https://github.com/antithesishq/bombadil) drives the running app with random actions and fails on a property violation. The example uses 0.7.10. Its `terminal` driver is experimental.

Start with one property per durable value on screen. For an append-only, unfiltered list, the note count should never decrease between visible states. Counting rows won't catch one note replacing another. Compare identities if that matters.

### Build

Install `@antithesishq/bombadil` as a dev dependency. Write one specification per UI runtime at `properties/<runtime>.ts`. Add `properties` to tsconfig `include` so the checker covers it:

```ts
import { actions, always } from "@antithesishq/bombadil";
import { extract } from "@antithesishq/bombadil/browser";

const listShown = extract((state) => state.document.querySelector("main ul") !== null);
const noteCount = extract((state) => state.document.querySelectorAll("main li").length);

const notesAreNeverLost = always(() => {
	const shownBefore = listShown.current;
	const countBefore = noteCount.current;

	return always(() => !shownBefore || !listShown.current || noteCount.current >= countBefore);
});

const waitWhileLoading = actions(() => {
	if (listShown.current) {
		return [];
	}

	return ["Wait"];
});

export { notesAreNeverLost, waitWhileLoading };

export * from "@antithesishq/bombadil/browser/defaults";
```

- Import `extract` from `@antithesishq/bombadil/browser`, which types `state`. Import `actions`, `always`, `eventually`, `now` and `next` from `@antithesishq/bombadil`.
- The last line adds Bombadil's own actions and its four default properties: `noUncaughtExceptions`, `noUnhandledPromiseRejections`, `noConsoleErrors` and `noHttpErrorCodes`.
- Extractors run even during loading. Check that the value is visible before comparing it, or the first reload can fail the property.
- Return `["Wait"]` from an exported action while loading. Otherwise a state with nothing to click ends the run with `Error: no actions available` (exit 1).

### Run and verify

Run the installed binary against the app:

```sh
node_modules/.bin/bombadil browser test --headless --exit-on-violation --time-limit=30s --output-path .bombadil --output-path-overwrite http://localhost:5173 properties/web.ts
```

Add `.bombadil` to `.gitignore`. Check the exit status:

- **0:** time limit reached without a violation.
- **2:** property violation. The report names the property, the failing state and a `--reproduce` command for the trace under `.bombadil`.
- **1:** other error.

For a negative fixture, put a static page that breaks one property under `properties/fixtures/`. Bombadil accepts `file://` origins.

In CI, start the app with empty data, wait for the origin to answer and run Bombadil. Stop the app even on failure. Expect exit 0 on the app and 2 on the fixture.

### A legacy repo

If a default property fails on the untouched app, replace `export *` with explicit exports:

- `defaultActions` from `@antithesishq/bombadil/browser/defaults`.
- Only the passing properties from `@antithesishq/bombadil/browser/defaults/properties`.

File a bug with the trace for each existing failure. Reinstate the property once the app satisfies it.
