# Effect

Default new Effect applications to [Alchemy Core, Domain and AI](alchemy.md). For web apps, use [Effect UI with Tailwind CSS v4](ui.md#effect-ui). Check patcher support before pinning [TypeScript kit](typescript.md) tools. Compatible versions: `@effect/tsgo` 0.78.0, Oxlint 1.96.0, oxlint-tsgolint 7.0.2009, TypeScript 7.0.2 and Effect 4.2.1.

## Project instructions

For new and existing TypeScript projects using Effect, include [Learning more about Effect](../templates/effect-agents.md) once in the project's `AGENTS.md`, as in the [Alchemy reference](../examples/alchemy/AGENTS.md#learning-more-about-effect). Keep local guidance. If an equivalent section exists, merge missing instructions there rather than appending a second copy.

The TypeScript kit includes the section when creating `AGENTS.md` if the root `package.json` already declares `effect` as a direct dependency. For a kept file, a workspace-only dependency or Effect added later, fold it in by hand. After install, verify both paths against the version each package resolves. Adapt paths for hoisted or nonstandard installs. If a release omits the guide or source, document the gap and a verified version-matched alternative where available.

## Source root and edge file

Map services to [runtime and client boundaries](../SPECIFICATION.md#layout-map-and-allowed-imports):

- **Contract:** separate shared `Schema` definitions, `Schema.TaggedError` failures and `effect/rpc` groups from handlers. In one runtime, keep declarations with their owner.
- **Client:** pair each `Context.Service` with its `Layer`. Inside `Effect.gen`, use `yield* Service`; `Service.use(...)` triggers `react/rules-of-hooks`.
- **Entry:** provide layers and run through one owned runner. Other code returns an Effect.

## Ceiling

### Patch oxlint

1. Pin `oxlint`, `oxlint-tsgolint` and `typescript` exactly per the `supported-components` table in `node_modules/@effect/tsgo/README.md`, even behind the kit or npm `latest`.
2. Run the pinned upstream `effect-tsgo patch --oxlint` directly for `effecttsgo/*` rules. Do not add a lifecycle hook.
3. Declare `usesEffect` in `typescript.json`. Verify compatible settings in both application and test files.

`effect-tsgo patch` exit 1 with `UnsupportedTargetPackageVersionError`: check pins. `Unknown plugin: 'effecttsgo'`: verify the patch reached the installed binary.

### Enable every stable rule

Run `node_modules/.bin/oxlint --rules --format=json` after patching and on upgrades. Inspect stable `effecttsgo` rules outside the nursery. Require nonempty results. Set each to error in the declarative policy, enable type awareness, and rerun [collision proofs](typescript.md#known-collisions).

Set `diagnostics` to `false` in `tsconfig.json` so patched `tsc` doesn't repeat oxlint diagnostics:

```json
{ "compilerOptions": { "plugins": [{ "name": "@effect/language-service", "diagnostics": false }] } }
```

Oxlint reads `namespaceImportPackages`, `allowedUnstableApis` and other rule options from this entry.

### Schema calls

Enabling `usesEffect` doesn't grant a narrowing. With explicit maintainer approval, set `approveSchemaStruct` to `true`. The ledger then sets `approvedNarrowings["eslint/new-cap"]` to allow only the extra name `Schema.Struct` via `capIsNewExceptions: ["Schema.Struct"]`. Oxlint matches names, not imports. A local `Schema.Struct` also matches.

On adoption and upgrades, including custom configs, run the [declaration and constructor checks](typescript.md#check-declarations-and-constructors). Lint [issue #15](https://github.com/drsh4dow/dunst/issues/15) in both source and test paths:

Use a fixture with a `Schema.Struct` point, numeric row and column fields, and a `Schema.Array` of points.

Expect `eslint(new-cap)` on `Schema.Struct` without approval or with Effect off, but not with both enabled. Verify `S.Struct({})`, `Schema.Widget()`, `Make(1)` and `Factory.Create(2)` still trigger that rule. Check other diagnostics separately. Patched Oxlint flags both `Schema.Number` fields under `effecttsgo/schema-number` because they accept `NaN` and infinities. Use `Schema.Finite` where the domain requires finite numbers.

## Known collisions

[Reproduce locally](gates.md#the-ceiling) before editing the ledger. Each spelling fails a different rule:

- `effecttsgo/async-function` vs. `typescript/promise-function-async`: return `Effect.runPromise(...)` with and without `async` on the function.
- `effecttsgo/prefer-effect-array` vs. `unicorn/no-array-method-this-argument`: `xs.map(f)` vs. `Array.map(xs, f)` from `effect`.
- `effecttsgo/prefer-namespace-import` vs. `import/no-namespace`: with `namespaceImportPackages: ["effect"]`, try `import { Effect } from "effect"` and `import * as Option from "effect/Option"`.

These are **not collisions**. Review needed idioms under [ledger policy](../SPECIFICATION.md#lint-ceiling-and-ledger):

- `eslint/no-underscore-dangle`: Effect's `_tag` discriminant.
- `eslint/new-cap` and `unicorn/throw-new-error`: review other capitalized calls like `Schema.TaggedError<X>()(...)` separately. Don't exempt a namespace.
- `eslint/max-classes-per-file`: multiple tagged errors and services per module.
- `eslint/no-redeclare`: schema and type sharing a name (`const Turn`, `type Turn`).
- `eslint/func-names`: `Effect.gen(function* () {})`.
- `eslint/no-magic-numbers`: inline literals like `Schedule.recurs(3)`.
- `promise/prefer-await-to-callbacks` and `unicorn/no-array-callback-reference`: misread combinator callbacks and Effect's `Array` module.
- `typescript/prefer-readonly-parameter-types`: Effect types aren't deeply readonly.
- `typescript/array-type`: offer Effect's style, `{ "default": "generic", "readonly": "generic" }`.
- `import/no-named-export`, `import/group-exports`, `import/exports-last` and `import/prefer-default-export`: inline named exports.
- `effecttsgo/unstable-api-usage` and `effecttsgo/api-stability-leak`: offer `allowedUnstableApis` for used unstable modules like `effect/http` before disabling either.

## Bans

Restrict `runPromise` to a runtime client exporting `start`:

- Extend the compiled ban policy beyond object/property pairs. Property-only `eslint/no-restricted-properties` catches `Effect.runPromise` and `E.runPromise`; test for false positives on unrelated objects.
- Cover named imports with `no-restricted-imports`.
- Disable the rule below **only for a single restricted property**. When [combining bans](typescript.md#bans), restate every other owner's restrictions in each override.

```jsonc
{
	"rules": {
		"eslint/no-restricted-properties": [
			"error",
			{
				"property": "runPromise",
				"message": "Return the Effect. The entry calls start from src/client/runtime/index.ts.",
			},
		],
	},
	"overrides": [
		{
			"files": ["src/client/runtime/index.ts"],
			"rules": { "eslint/no-restricted-properties": "off" },
		},
	],
}
```

| API                                                                                   | Owner                          | Message                                     |
| ------------------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------- |
| `runPromise`, `runFork`, `runSync`, `runCallback`, with their `Exit` and `With` forms | `client/runtime/`              | Return the Effect. The entry calls `start`. |
| `effect/http`                                                                         | `client/http/`                 | Call `request` from the HTTP client.        |
| `effect/FileSystem`, `effect/sql`, `effect/persistence`                               | The client that owns the value | Name the client's read or write function.   |

`effecttsgo` rules `global-*`, `process-env*`, `node-builtin-import` and `new-promise` ban runtime globals everywhere and name replacement services. Disable only the relevant rule in its owner's override.

## Comment check

The [TypeScript comment check](typescript.md#comment-check) rejects `// oxlint-disable-next-line effecttsgo/<rule>` and `@effect-diagnostics`. Scope owner access in the ledger.

## Baseline

Use [compiled budgets](gates.md#the-baseline). Include Effect and compiler findings outside native suppressions.

## Check command

Run `dunst check:cold`. Verify an Effect diagnostic and a type error independently before relying on combined reporting.
