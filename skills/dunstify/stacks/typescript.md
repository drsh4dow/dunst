# TypeScript

The kit uses Node 26.15.1, pnpm 12.30.1, oxlint, oxfmt and TypeScript 7. `dunst init --language typescript` copies it, and its `AGENTS.md` lists the commands. Keep `tools/api/package.json` with the project. TypeDoc needs its own TypeScript 6 dependency. In an existing project, keep the package manager and refresh its lockfile after `init` adds the lint tools. `dunst prepare` honors npm, Yarn and Bun lockfiles.

Choose a [web UI](ui.md) after the application stack. For Effect, apply the [Effect checks](effect.md).

## Adopt

1. For a migration, [pin](../pins.md) stored and returned JSON before you fix lint. `eslint/sort-keys` can reorder keys.
2. Give each outside system an owner and a function in `ownership.ts`. `oxlint.config.ts` turns them into bans. Spread the project's own rules into that file.
3. Run `oxlint --rules` after an upgrade, and compare the settings it resolves for a source file and a test file. Check `.tsx` separately.
4. Lint one file under `src/` and one test file. Two adjacent `const` statements must pass, and joining them with a comma must report `eslint(one-var)`. `new URL(...)` must pass, and dropping `new` must report `eslint(new-cap)`.

## Imports

Use package subpaths with extensions, such as `#src/client/config/index.ts`. Use `index.tsx` for an edge that contains JSX.

For several runtimes, add one subpath per runtime and extend `.dependency-cruiser.json`:

```json
{
	"name": "runtimes-apart",
	"severity": "error",
	"comment": "Cross runtimes through a contract in shared/.",
	"from": { "path": "^src/(?!shared/)([^/]+)/" },
	"to": { "path": "^src/", "pathNot": ["^src/$1/", "^src/shared/"] }
}
```

- Update the depth in the `edge-file` rule. Its captures cover six levels below `src/`.
- A capture becomes unescaped regex text. A folder such as `[id]` needs its own negative test.
- Prove that a type-only import across runtimes fails.

## Discovery

Node keeps the generated registry. Vite can use `import.meta.glob("./features/*/route.tsx", { eager: true })` instead. Before you switch, add `vite/client` to `types`, check the exports of every matched module, and prove that the glob respects the boundaries, because dependency-cruiser does not see it.

## Not collisions

- `no-void` with floating promises: keep the promise and await it where the caller can see it.
- `no-rest-spread-properties` with `prefer-object-spread`: copy the fields, or use `Object.assign(structuredClone(value), { text })` when a clone is right.
- `no-ternary` with `prefer-ternary`: return early.

## Bans

Try globals, `globalThis` properties and named imports. `no-restricted-properties` cannot target `import.meta`, so `dunst lint` covers `import.meta.env`.

## Test value

Pin a mutation tool that supports the project's test runner. Read the survivors even when it exits 0.
