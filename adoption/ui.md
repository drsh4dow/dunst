# UI

## Recommended stack

**New [TypeScript](typescript.md) app:** consider shadcn/ui on UI SDK, `cn` and [`@shadcn/lint`](#lint-plugin). This React example uses Vite, `cn` 0.5.2 and `@ui-sdk/core` and `@ui-sdk/react` 0.1.0-beta.24:

```sh
npx shadcn@4.24.1 init --base ui-sdk --template vite --name my-app --preset nova --no-monorepo
```

Other templates: `next`, `start`, `react-router`, `laravel`, `astro`. Without `--preset` and `--no-monorepo`, unattended runs can exit 0 without writing files. Verify `components.json`, `src/components/ui/button.tsx` and the `cn` re-export in `src/lib/utils.ts`.

**Existing apps:** keep the component library and base. On Tailwind v3 keep `tailwind-merge`; `cn` requires v4. On v4 [baseline](gates.md#the-baseline) plugin findings. If switching from `clsx` and `tailwind-merge`, run `npx shadcn@4.24.1 migrate cn`, compare merged classes and commit separately.

## Lint plugin

`@shadcn/lint` 0.2.5 requires Tailwind v4, Node 20.19+ and Oxlint 1.80+ or ESLint 9.30+. Merge into the [kit config](../templates/typescript/oxlint.config.ts) without replacing plugins, rules or overrides. Review narrowings and overrides under the [ledger policy](../SPECIFICATION.md#lint-ceiling-and-ledger):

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

- `layout` allows margin and width. Bare `"error"` rejects all caller classes.
- Match the override to `components.json`’s `ui` alias. Without it, generated `button.tsx` fails `no-arbitrary-values` six times. Get [approval](../SPECIFICATION.md#exceptions-and-suppressions) before adopting it.
- Test `p-[13px]` outside that directory. Expect a suggestion to use `p-3.25`.

ESLint flat config: keep rules and overrides; use `import { plugin as shadcn } from "@shadcn/lint"` and `plugins: { shadcn }`. For Vue or Svelte templates use ESLint with `vue-eslint-parser` or `svelte-eslint-parser`; Oxlint reads only scripts.

## UI properties

[Bombadil](https://github.com/antithesishq/bombadil) tests [optional CI properties](../SPECIFICATION.md#core-and-optional-gates) with random actions. Start with one property per visible durable value. An unfiltered append-only list must never shrink. Compare IDs to detect replacements.

### Build

Add `@antithesishq/bombadil` 0.7.10 to dev dependencies and `properties` to tsconfig `include`. Write `properties/<runtime>.ts` per UI runtime:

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

Compare only visible states: extractors run during reloads. Offer `Wait` while loading or an empty screen can end the run with `no actions available`. The re-export adds default actions and checks for uncaught exceptions, unhandled rejections, console errors and HTTP errors.

### Run and verify

```sh
node_modules/.bin/bombadil browser test --headless --exit-on-violation --time-limit=30s --output-path .bombadil --output-path-overwrite http://localhost:5173 properties/web.ts
```

Ignore `.bombadil` in Git. In CI, start with empty data, wait for the origin and stop the app even on failure. Check exit codes:

- **0** on the app: no violation before timeout.
- **2** on a `file://` page under `properties/fixtures/` breaking one property. The report gives the property, state and `--reproduce` command.
- **1** for other errors.

### A legacy repo

If defaults fail before migration, replace `export *` with `defaultActions` from `@antithesishq/bombadil/browser/defaults` and only passing properties from `@antithesishq/bombadil/browser/defaults/properties`. File each failure with its trace. Restore the property after fixing it.
