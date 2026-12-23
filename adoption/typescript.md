# TypeScript

## Kit

[TypeScript template](../templates/typescript/): [one runtime](../SPECIFICATION.md#shipped-kit-mapping), Node 26.15.1, npm 11.21.3, and [pinned dependencies](../templates/typescript/package.json). For Effect, include the [project instructions](effect.md#project-instructions) and apply the [Effect checks](effect.md#ceiling). Choose the [web UI](ui.md#recommended-stack) after the application stack.

1. Check [tool coverage](gates.md#the-gates) before installing. For migrations, [pin](pins.md) stored and returned JSON bytes before fixes: `eslint/sort-keys` can reorder keys. Format separately with the pinned `node_modules/.bin/oxfmt`.
2. Apply the `typescript` kit and [map the workspace](workspace.md#map-the-work). Check `package.json` and `tsconfig.json` against [merge rules](../DISTRIBUTION.md#apply-a-kit). Resolve conflicts manually. Keep project and gate tests. Keep the `tools/api` workspace for TypeDoc. The base lock covers tooling. Only `--sample` adds the links API dependencies and its separate lock. After merging a project manifest, reconcile its own lock with npm 11.21.3 and review the changes before installation. Run `dunst prepare` and `node_modules/.bin/oxfmt` in the target.
3. Assign each ban an owner and exported function ([links API](../templates/fixtures/typescript/sample/), [sample fills](../templates/fixtures/typescript/sample-fills.json)). Match environment owner and message across ast-grep and oxlint. Review [size limits](../templates/typescript/size-limits.txt) against the actual files.
4. Keep the reserved filename, export, entry type, and supplying client consistent. Run `dunst registry` and `dunst registry --check`.
5. For migrations, apply safe fixes with `node_modules/.bin/oxlint --fix <path>` and review the rest.

## Source root and edge file

Use package subpaths with extensions (`#src/client/config/index.ts`); `import/no-relative-parent-imports` rejects `../`. Map runtimes separately, e.g. `"imports": { "#shared/*": "./src/shared/*", "#web/*": "./src/web/*" }`. Pair `allowImportingTsExtensions` with `noEmit` in [tsconfig](../templates/typescript/tsconfig.json). Use `index.tsx` for JSX edges.

**Node:** keep the generated registry. It imports feature edges. Vite discovery is unavailable at runtime.

**Vite 8.4.1:** `import.meta.glob("./features/*/route.tsx", { eager: true })` resolves relative to the caller. Before replacing the registry:

- Add `vite/client` to `compilerOptions.types`. Verify every matched module's exports, not just the glob call.
- Prove the pattern respects boundaries. Dependency-cruiser misses glob imports.
- Keep the generator unless you prove [typed discovery](../SPECIFICATION.md#discovery-and-registries). Then test the replacement and remove generator, registry, `--check` step and fixture together.

## Ceiling

Review the kit ledger in `typescript.json` under [ledger policy](../SPECIFICATION.md#lint-ceiling-and-ledger). Approvals do not transfer. Keep the reviewed ceiling declarative. Verify effective source and test rules after changes. Check `.tsx` coverage separately when expanding `.ts` globs.

### Check declarations and constructors

On adoption and every upgrade, run these checks even if you maintain your own config:

1. Use `dunst gates` with the approved `ceiling.json` and `typescript.json`. Check the base rules and all matching overrides for representative source and test paths. Verify `eslint/one-var: ["error", "never"]` (printed as `"one-var": ["deny", "never"]`). If missing, seek approval for the ledger entry. Merging declarations can move work across a guard.
2. Lint temporary files in **both** paths before formatting. Two adjacent `const` statements must pass. Joining them with a comma must report `eslint(one-var)`. Check `new URL("https://example.org")` passes and dropping `new` reports `eslint(new-cap)`. Check the rule names, not just the exit code.
3. Keep the paired fixtures in `dunst test:kits` in sync with local globs. For Effect, also [probe direct schema calls](effect.md#schema-calls).

## Known collisions

After plugin or pin changes, retest both rules on every spelling. The test matches [proof directories](../templates/fixtures/typescript/collisions/) to `collisions` and `narrowedCollisions`. Type/value imports need only one option narrowed.

Try alternatives before claiming a collision:

- `no-void` and floating promises: retain `lastDelivery = deliver(note)` and await it at a caller-visible boundary.

- `no-rest-spread-properties` and `prefer-object-spread`: copy explicitly or, if cloning is correct, use `Object.assign(structuredClone(value), { text })`.
- `number-literal-case` with oxfmt: try decimal. `no-ternary` with `prefer-ternary`: try early return. Check `sort-imports` with oxfmt import sorting off and `dot-notation` with `noPropertyAccessFromIndexSignature` before relaxing either.
- `value === globalThis.undefined` can satisfy `no-undefined`, `eqeqeq`, `no-typeof-undefined`, `no-null` and `strict-boolean-expressions` together. That's evidence against a collision, not a reason to qualify `undefined` throughout the project. If qualification only serves lint, [review the rule](gates.md#the-ceiling).

Requiring safety comments on assertions while banning comments effectively bans assertions.

## Boundaries

Check dependency-cruiser's module count: with TypeScript 7, the older compiler API parser can pass on zero modules. The dependency graph uses `parser: "swc"` and `tsPreCompilationDeps` for type-only edges.

For multiple runtimes, adapt `folders-by-row`, root and layer rules; keep `no-circular`. In `forbidden`, `to.pathNot` allows destinations and `$1` reuses the `from.path` capture. Example for runtimes directly under `src/` alongside `shared/`:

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

Complete the [import map](../SPECIFICATION.md#layout-map-and-allowed-imports) beyond these examples. Check:

- **Runtime depth:** update the second `edge-file` destination exclusion. Before JSON escaping: `^src/(?:[^/]+/(?:features|client|primitives)|shared)/[^/]+(?:/index\.tsx|/index\.ts|)$`.
- **Nested edges:** keep the captured-prefix check. Explicit captures cover six levels below `src/`; test deeper paths. Use `(x|)` for optional segments; dependency-cruiser rejects nested quantifiers as unsafe.
- **Route names:** captures become unescaped regex text. To avoid false rejections, the kit skips importers under names with regex characters like `[id]/page.ts`. Prefer letters, digits, `-` and `_`. For required special names, check imports mechanically and add a negative route fixture.

## Bans

Declare owners and replacement functions in `typescript.json`. Check globals, object properties, and named imports. Restate every other owner’s restrictions in overrides. Pair each ban with a passing owner and a failing caller.

- Timers, animation frames, idle callbacks and `fetch`: test bare globals and `globalThis` properties. Check the `ipcRenderer` named import from `electron`.
- `no-restricted-properties` can't target `import.meta`. Adapt the environment rule for direct, optional, bracket and destructured access, including `({ env: name } = import.meta)`. Unrelated `env` fields should pass.

## Comment check

The comment scan needs separate `TypeScript` and `Tsx` documents for different extensions. Both match `comment`, including JSX `{/* */}`, not shebangs. [Inventory](gates.md#the-comment-check) `@ts-ignore`, `@ts-expect-error`, `oxlint-` and `oxfmt-` directives.

## Baseline

Use the [compiled budget commands](gates.md#the-baseline). On moves update suppressions, both import endpoints, size limits, and per-file counts together.

## Mutation tool

For [Test value](gates.md#the-check-command), pin a mutation tool compatible with the project's test runner. Compare killed IDs and inspect survivors even on exit 0.

## Check command

Use `dunst gates` and `dunst check`. In the sample, run `node --test src/links-api.test.ts` as a separate smoke test. Expect all four tests to pass.
