# Effect

For a new Effect application, start from [Alchemy](alchemy.md). For a web app, use [Effect UI](ui.md#effect-ui). Pin versions that the Effect patcher supports: `@effect/tsgo` 0.78.0, oxlint 1.96.0, oxlint-tsgolint 7.0.2009, TypeScript 7.0.2 and Effect 4.2.1.

## Project instructions

`AGENTS.md` needs the section "Learning more about Effect" once. `dunst init` adds it when the root `package.json` declares `effect` and `AGENTS.md` does not exist yet. Otherwise copy it from `templates/effect-agents.md` in the Dunst package and merge it with local guidance. After installation, check that both paths in it exist for the version each package resolves.

## Layout

- **Contract.** Keep `Schema` definitions, `Schema.TaggedError` failures and `effect/rpc` groups apart from handlers.
- **Client.** Pair each `Context.Service` with its `Layer`. Inside `Effect.gen`, use `yield* Service`. `Service.use(...)` triggers `react/rules-of-hooks`.
- **Entry.** Provide layers and run through one owned runner. Other code returns an Effect.

## Patch oxlint

1. Pin `oxlint`, `oxlint-tsgolint` and `typescript` to the `supported-components` table in `node_modules/@effect/tsgo/README.md`, even if the kit is ahead.
2. Run `effect-tsgo patch --oxlint` as an explicit step in the lint command, not as a lifecycle hook.
3. Set `effect` to `true` in `ownership.ts`.
4. Run `oxlint --rules --format=json`. Turn on every stable `effecttsgo` rule as an error.
5. Stop `tsc` from repeating the same findings:

   ```json
   { "compilerOptions": { "plugins": [{ "name": "@effect/language-service", "diagnostics": false }] } }
   ```

`UnsupportedTargetPackageVersionError` means that a pin is wrong. `Unknown plugin: 'effecttsgo'` means that the patch did not reach the installed binary. Test an Effect finding and a type error separately before you trust the check.

## Rules that need a decision

With approval, allow `Schema.Struct` through `capIsNewExceptions` in `eslint/new-cap`. Oxlint matches the name and not the import. `S.Struct({})` and `Schema.Widget()` must still fail. The patched rules reject `Schema.Number` because it accepts `NaN`, so use `Schema.Finite`.

Real collisions, to confirm on your pins:

- `effecttsgo/async-function` with `typescript/promise-function-async`
- `effecttsgo/prefer-effect-array` with `unicorn/no-array-method-this-argument`
- `effecttsgo/prefer-namespace-import` with `import/no-namespace`

Not collisions, but normal Effect code trips them, so ask for approval: `no-underscore-dangle` (`_tag`), `max-classes-per-file`, `no-redeclare` (a schema and type with one name), `func-names` (`Effect.gen(function* () {})`), `no-magic-numbers`, `prefer-await-to-callbacks`, `no-array-callback-reference`, `prefer-readonly-parameter-types` and the named-export rules. For unstable modules, list them in `allowedUnstableApis` before you turn a rule off.

## Bans

| API | Owner | Message |
| --- | --- | --- |
| `runPromise`, `runFork`, `runSync`, `runCallback` and their `Exit` and `With` forms | `client/runtime/` | Return the Effect. The entry calls `start`. |
| `effect/http` | `client/http/` | Call `request` from the HTTP client. |
| `effect/FileSystem`, `effect/sql`, `effect/persistence` | the client that owns the value | Name the client's function. |

Ban `runPromise` by property with `no-restricted-properties` and by name with `no-restricted-imports`. An override replaces the whole list, so repeat the bans of the other owners.
