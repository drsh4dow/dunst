# TypeScript

## Kit

The [TypeScript template](../templates/typescript/) targets [one runtime](../SPECIFICATION.md#shipped-kit-mapping). Examples use Bun 1.4.5, Node 26 and the [pinned dependencies](../templates/typescript/package.json). Add [Effect](effect.md) or [web UI](ui.md) checks as needed.

1. **Before installing**, check [tool coverage](gates.md#the-gates). For a migration, [pin](pins.md) stored and returned JSON bytes before any fixes: `eslint/sort-keys` can reorder keys. Format separately with `bunx oxfmt@0.81.0`.
2. **Apply the `typescript` kit.** Check `package.json` and `tsconfig.json` against the [merge rules](../DISTRIBUTION.md#apply-a-kit). Resolve conflicts by hand, keeping project and gate tests. Run `bun install` and `node_modules/.bin/oxfmt` in the target.
3. **Assign each ban** to an owner and exported function using the [links API](../templates/fixtures/typescript/sample/) and [sample fills](../templates/fixtures/typescript/sample-fills.json). Match the environment owner and message in ast-grep and oxlint. Preserve the [vendored file's size entry](../templates/typescript/size-limits.txt).
4. **Configure the [registry generator](../templates/typescript/tools/registry.ts).** Set the reserved filename, export, entry type and client supplying that type together. If you rename the entry or registry, update `root-files`, `root-files-orphan` and `root-imports` in the boundary config. Run `bun tools/registry.ts`.
5. **For a new repository** without a baseline, omit `tools/budget.ts`. For a migration, apply safe fixes with `node_modules/.bin/oxlint --fix <path>` and review the rest.

When migrating JSON APIs, replay old requests and stored records through the boundary schema. Silently replacing a value or returning 400 for a previously valid request changes behavior. If preserving key order requires a file override, use `approvedExemptions` under the [exception policy](../SPECIFICATION.md#exceptions-and-suppressions).

## Source root and edge file

Use package subpaths with extensions (`#src/client/config/index.ts`): `import/no-relative-parent-imports` rejects `../`. Map each runtime separately, e.g. `"imports": { "#shared/*": "./src/shared/*", "#web/*": "./src/web/*" }`. Keep `allowImportingTsExtensions` with `noEmit` in [tsconfig](../templates/typescript/tsconfig.json). Use `index.tsx` for an edge containing JSX.

**Node and Bun:** keep the generated registry. It imports feature edge files and formats through `oxfmt --stdin-filepath=<registry>` before comparing. Neither runtime provides Vite's `import.meta.glob`; `bun build` can leave a call that throws `TypeError` at runtime.

**Vite 8.4.1:** `import.meta.glob("./features/*/route.tsx", { eager: true })` resolves relative to the caller. Before replacing the registry:

- Add `vite/client` to `compilerOptions.types`. Verify each matched module's exports, not just the glob call.
- Prove the pattern cannot cross a boundary. Dependency-cruiser doesn't record glob imports.
- If you can't prove [typed discovery](../SPECIFICATION.md#discovery-and-registries), keep the generator. Otherwise test the replacement and remove the generator, registry, `--check` step and fixture together.

## Ceiling

Review `ignorePaths`, `approvedOffs`, `approvedNarrowings` and `approvedExemptions` with maintainers under the [ledger policy](../SPECIFICATION.md#lint-ceiling-and-ledger). The [oxlint config](../templates/typescript/oxlint.config.ts) builds settings from these entries and their reasons.

- **Presets:** check resolved rules for source and tests. Cloudflare delegates some `.ts` correctness checks to the compiler. `presetLooseningsUndone` restores relaxed rules, including exhaustiveness. The config ignores itself: oxlint requires a default export that `import/no-default-export` rejects.
- **Plugins:** `quality` covers much of [anti-slop](../templates/typescript/tools/oxlint/anti-slop/UPSTREAM.md). `no-module-mocking` recognizes `vi` and `jest`, not Bun. Scope `jest` to Bun tests or `vitest` to Vitest tests; global `vitest/require-hook` can flag app code. Consider `react-perf`, `nextjs` or `vue` for those stacks. Check `.tsx` coverage when expanding `.ts` globs.
- **Rule counts:** compare `scope` and `category` in `node_modules/.bin/oxlint --rules --format=json` with `number_of_rules` from `node_modules/.bin/oxlint --format=json src`. Recount after upgrades, accounting for presets, JS plugins, exclusions and overrides. The original sample reported 652 rules, plus four with `usesEffect`.
- **Compiler errors:** `typeAware` and `typeCheck` use `oxlint-tsgolint`. Confirm `typescript(TS2322)` appears for a type mismatch before dropping a separate `tsc` step.

## Known collisions

After changing plugins or pins, rerun the [test](../templates/collisions.test.ts) on both rules and every spelling. It matches [proof directories](../templates/fixtures/typescript/collisions/) to `collisions` and `narrowedCollisions`. The type/value import case narrows one option instead of disabling a rule.

Before declaring a collision, try these alternatives:

- For `no-void` and floating promises, keep the promise (`lastDelivery = deliver(note)`) and await it at a boundary the caller can wait on.
- For `prefer-readonly-parameter-types` with `Bun.serve`, narrow the `fetch` parameter to `Readonly<Pick<Request, "json" | "url">>` if those are the only members used.
- For `no-rest-spread-properties` and `prefer-object-spread`, copy properties explicitly or, if cloning is correct, use `Object.assign(structuredClone(value), { text })`.
- For `number-literal-case` with oxfmt, try decimal. For `no-ternary` with `prefer-ternary`, try an early return. Check `sort-imports` with oxfmt's import sorting off and `dot-notation` with `noPropertyAccessFromIndexSignature` before relaxing either.
- `value === globalThis.undefined` can satisfy `no-undefined`, `eqeqeq`, `no-typeof-undefined`, `no-null` and `strict-boolean-expressions` together. An awkward legal spelling is not proof of a collision.

A safety-comment requirement for type assertions plus the comment gate effectively bans the assertion. The [gate tests](../templates/typescript/tools/gates.test.ts) include a cast fixture.

## Boundaries

Check dependency-cruiser's module count. With TypeScript 7, the older compiler API parser can cruise zero modules and exit successfully. The [kit config](../templates/typescript/.dependency-cruiser.json) uses `parser: "swc"` and `tsPreCompilationDeps` to include type-only edges.

For multiple runtimes, replace the single-root assumptions in `folders-by-row` and the root and layer rules. Preserve `no-circular`. In `forbidden` rules, `to.pathNot` lists permitted destinations; `$1` reuses the capture from `from.path`. For example, with each runtime directly under `src/` alongside `shared/`:

```json
[
	{
		"name": "runtimes-apart",
		"severity": "error",
		"comment": "Cross runtimes through a contract in shared/.",
		"from": { "path": "^src/(?!shared/)([^/]+)/" },
		"to": { "path": "^src/", "pathNot": ["^src/$1/", "^src/shared/"] }
	},
	{
		"name": "contract-imports-no-runtime",
		"severity": "error",
		"comment": "Move runtime logic out of shared/.",
		"from": { "path": "^src/shared/" },
		"to": { "path": "^src/", "pathNot": ["^src/shared/"] }
	},
	{
		"name": "client-imports",
		"severity": "error",
		"comment": "Call clients from features, not the reverse.",
		"from": { "path": "^(src/[^/]+/)client/" },
		"to": { "path": "^src/", "pathNot": ["^$1(client|primitives)/", "^src/shared/"] }
	}
]
```

Complete the [import map](../SPECIFICATION.md#layout-map-and-allowed-imports) beyond these examples. Check three edge cases:

- **Runtime depth:** update the second `edge-file` destination exclusion. Example before JSON escaping: `^src/(?:[^/]+/(?:features|client|primitives)|shared)/[^/]+(?:/index\.tsx|/index\.ts|)$`.
- **Nested edges:** keep the captured-prefix check. Explicit captures cover six levels below `src/`; test deeper paths. Use `(x|)` for optional segments because dependency-cruiser rejects nested quantifiers as unsafe.
- **Route names:** captures become unescaped regex text. The kit skips importers under names with regex characters, e.g. `[id]/page.ts`, to avoid false rejections. Prefer letters, digits, `-` and `_`. If a framework requires special names, check those imports mechanically and add a negative route fixture.

## Bans

The [ban entries](../templates/typescript/tools/bans.ts) supply `globals`, `[object, property]` pairs and `[module, importNames]` tuples. `offs` allows an owner to use a spelling that another rule also bans, such as `node/no-process-env`. An override replaces a rule's options: restate every ban except the owner's. For multiple runtimes, generate overrides from a separate list for each. The [gate tests](../templates/typescript/tools/gates.test.ts) generate negative examples from those entries.

For React, check named imports of `useEffect`, `useLayoutEffect` and `useInsertionEffect`, plus `React` property accesses. A restricted `importNames` can also reject namespace imports. For timers, animation frames, idle callbacks and `fetch`, exercise bare globals and `globalThis` properties. Check `ipcRenderer` as a named import from `electron`.

`no-restricted-properties` cannot target `import.meta` as an object. Adapt the [environment rule](../templates/typescript/rules/no-import-meta-env.yml) for direct, optional, bracket and destructured access, including `({ env: name } = import.meta)`. A field named `env` on an unrelated object should pass.

## Comment check

The [ast-grep rule](../templates/typescript/rules/no-comments.yml) has two documents because `TypeScript` and `Tsx` scan different extensions. Both use `comment`, including JSX `{/* */}`; a shebang is a different node. Check `@ts-ignore`, `@ts-expect-error` and `oxlint-` and `oxfmt-` directives during [inventory](gates.md#the-comment-check).

## Baseline

Run `bun tools/budget.ts record`, `bun tools/budget.ts` to check, and `bun tools/budget.ts finish` at zero. See the [budget script](../templates/typescript/tools/budget.ts) and [cleanup precautions](gates.md#the-baseline). On moves, update all four stores:

- `oxlint-suppressions.json` from `--suppress-all` and `--prune-suppressions`;
- `.dependency-cruiser-known-violations.json` from `depcruise src --baseline`, including **both** ends of each edge;
- `budget.txt` for compiler and Effect codes outside native suppressions and each `rules/*.yml` match;
- `size-limits.txt` for file and folder counts.

## Mutation tool

For [Test value](gates.md#the-check-command), pin `@stryker-mutator/core` in `devDependencies`. StrykerJS 10.1.1 has no Bun runner, so use the command runner:

```sh
bunx stryker run --mutate 'src/features/billing/**/*.ts,!src/features/billing/**/*.test.ts' --testRunner command --commandRunner.command 'bun test src/features/billing' --reporters clear-text
```

A second `--mutate` replaces the first; pass one comma-separated list. Survivors can coexist with exit 0, so inspect the report. With Vitest, install `@stryker-mutator/vitest-runner` and replace the command runner options with `--testRunner vitest`.

## Check command

Run `bun run gates` or `bun run check` from the target root. Keep the sorted ast-grep scans, `depcruise` and `oxlint` sequence in the [manifest](../templates/typescript/package.json) synchronized with `rawSteps` in the budget script while migrating.
