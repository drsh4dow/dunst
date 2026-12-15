# Effect

Use the [TypeScript kit](typescript.md), but check the patcher's supported versions before pinning tools. These examples use `@effect/tsgo` 0.69.0, oxlint 1.93.0, oxlint-tsgolint 7.0.2007, TypeScript 7.0.2, effect 4.1.4 and ast-grep 0.51.3.

## Source root and edge file

Map Effect services to the [runtime and client boundaries](../SPECIFICATION.md#layout-map-and-allowed-imports):

- **Contract:** separate shared `Schema` definitions, `Schema.TaggedError` failure schemas and `effect/rpc` groups from their handlers. In one runtime, keep declarations with their owner.
- **Client:** pair each `Context.Service` with its `Layer`. Inside `Effect.gen`, use `yield* Service` to avoid the `react/rules-of-hooks` diagnostic on `Service.use(...)`.
- **Entry:** provide layers and run the program through one owned runner. Other code returns an Effect.

## Ceiling

### Patch oxlint

1. Find the table between the `supported-components` markers in `node_modules/@effect/tsgo/README.md`. Pin `oxlint`, `oxlint-tsgolint` and `typescript` to exact supported versions, even if they trail the kit or npm `latest`.
2. Add `"prepare": "effect-tsgo patch --oxlint"` to `package.json` scripts. The patch adds `effecttsgo/*` to oxlint.
3. Set `usesEffect` to `true` in the [kit ledger](../templates/typescript/oxlint.config.ts) for the separate [vendored Effect rules](../templates/typescript/tools/oxlint/anti-slop/effect/).

If `effect-tsgo patch` exits 1 with `UnsupportedTargetPackageVersionError`, check the pins. If oxlint reports `Unknown plugin: 'effecttsgo'`, check that `prepare` successfully patched the installed binary.

### Enable every stable rule

The `strict` preset includes only default rules. Generate the full list from patched oxlint on installation and after every `@effect/tsgo` upgrade:

```bash
./node_modules/.bin/oxlint -c <(echo '{}') --rules --format=json | node -e '
const rules = JSON.parse(require("fs").readFileSync(0, "utf8"))
  .filter((r) => r.scope === "effecttsgo" && r.category !== "nursery")
  .map((r) => [`effecttsgo/${r.value}`, "error"]);
if (!rules.length) throw new Error("No stable effecttsgo rules found. Check the patched binary.");
console.log(JSON.stringify({ plugins: ["effecttsgo"], options: { typeAware: true }, rules: Object.fromEntries(rules) }, null, 2));
' > oxlint-effect.tmp && mv oxlint-effect.tmp oxlint-effect.json
```

The empty `-c` config bypasses project rules the upgrade may have removed. Add `"./oxlint-effect.json"` to `extends` after the preset in `oxlint.config.ts`. It enables the `effecttsgo` plugin and type-aware mode. Rerun the [TypeScript collision proofs](typescript.md#known-collisions).

Set `diagnostics` to `false` in the `tsconfig.json` language service entry. Otherwise patched `tsc` repeats oxlint's Effect diagnostics.

```json
{ "compilerOptions": { "plugins": [{ "name": "@effect/language-service", "diagnostics": false }] } }
```

Set `namespaceImportPackages`, `allowedUnstableApis` and other rule options in that entry. Oxlint reads them there.

## Known collisions

[Reproduce these pairs locally](gates.md#the-ceiling) before changing the ledger:

- `effecttsgo/async-function` vs. `typescript/promise-function-async`: return `Effect.runPromise(...)` from a function. Try with `async` and without.
- `effecttsgo/prefer-effect-array` vs. `unicorn/no-array-method-this-argument`: compare `xs.map(f)` with `Array.map(xs, f)` from `effect`.
- `effecttsgo/prefer-namespace-import` vs. `import/no-namespace`: set `namespaceImportPackages: ["effect"]`. Try `import { Effect } from "effect"` and `import * as Option from "effect/Option"`.

Each spelling fails a different rule in its pair. These other findings are **not collisions**. If the project needs the idiom, review changes under the [ledger policy](../SPECIFICATION.md#lint-ceiling-and-ledger):

- `eslint/no-underscore-dangle` on `_tag`, Effect's discriminant.
- `eslint/new-cap` and `unicorn/throw-new-error` on capitalized calls such as `Schema.Struct(...)` and `Schema.TaggedError<X>()(...)`. Offer `{ "capIsNew": false }` for the first.
- `eslint/max-classes-per-file` on tagged errors and services, several per module.
- `eslint/no-redeclare` on a schema and its type, `const Turn` and `type Turn`.
- `eslint/func-names` on `Effect.gen(function* () {})`.
- `eslint/no-magic-numbers` on inline literals such as `Schedule.recurs(3)`.
- `promise/prefer-await-to-callbacks` and `unicorn/no-array-callback-reference`, which misread Effect combinator callbacks and the `Array` module.
- `typescript/prefer-readonly-parameter-types`, since Effect's types are not deeply readonly.
- `typescript/array-type`. Offer `{ "default": "generic", "readonly": "generic" }`, the style of Effect's own source.
- `import/no-named-export`, `import/group-exports`, `import/exports-last` and `import/prefer-default-export`, since Effect modules export each value by name, inline.
- `effecttsgo/unstable-api-usage` and `effecttsgo/api-stability-leak` on Effect's unstable modules, such as `effect/http`. Offer `allowedUnstableApis` with the modules the repo uses before either rule goes off.

## Bans

To restrict `runPromise` to a runtime client exporting `start`:

- Extend the [ban builder](../templates/typescript/tools/bans.ts) beyond object/property pairs. A property-only `eslint/no-restricted-properties` entry catches both `Effect.runPromise` and `E.runPromise`. Test unrelated objects too: the rule can be too broad.
- Cover named imports with `no-restricted-imports`.
- Use the override below **only for a single restricted property**. When [combining bans](typescript.md#bans), restate all other owners' restrictions in each override instead of disabling the rule.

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

Start with these API owners:

| API                                                                                   | Owner                          | Message                                     |
| ------------------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------- |
| `runPromise`, `runFork`, `runSync`, `runCallback`, with their `Exit` and `With` forms | `client/runtime/`              | Return the Effect. The entry calls `start`. |
| `effect/http`                                                                         | `client/http/`                 | Call `request` from the HTTP client.        |
| `effect/FileSystem`, `effect/sql`, `effect/persistence`                               | The client that owns the value | Name the client's read or write function.   |

The `effecttsgo` rules `global-*`, `process-env*`, `node-builtin-import` and `new-promise` already ban runtime globals everywhere and name the replacement service. To allow one API, disable its rule only in its owner's override.

## Comment check

The [TypeScript comment check](typescript.md#comment-check) rejects both `// oxlint-disable-next-line effecttsgo/<rule>` and `@effect-diagnostics` comments. Scope an owner's API access in the ledger instead.

## Baseline

Look for `effecttsgo(<rule>)` in oxlint output. The [budget script](../templates/typescript/tools/budget.ts) counts findings outside native suppressions in `budget.txt` alongside `typescript(TS…)` codes.

## Check command

Enable lifecycle scripts in CI so `prepare` runs before the check. Patched `oxlint` reports Effect rules and compiler errors together. No separate `tsc` step is needed.
