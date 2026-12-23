# Coding standards

Use Node 26.15.1 with npm 11.21.3 on Linux x86-64. Node's built-in test runner uses the same version as Node. `package-lock.json` pins the tools and their dependencies. `dunst prepare` runs npm ci without lifecycle scripts. Once npm has cached the packages, use `dunst prepare --offline`.

Run `dunst gates` for static checks, `dunst check` for gates followed by tests, or `dunst check:cold` for a fresh run. Add interface tests as `src/**/*.test.ts`.

## Smoke test for the links API

In the distribution checkout, run `dunst kit apply /absolute/path/to/empty-git-root --language typescript --sample`. From the target root, run:

```text
dunst prepare
dunst registry
dunst registry --check
dunst check:cold
node --test src/links-api.test.ts
```

Expect four passing tests. They start a loopback server, list links, check reachability, reject bad input and check health. To run the server yourself, use `node src/index.ts`. A GET to `http://localhost:3000/health` returns `ok`.

For the full kit suite, set `DUNST_BIN` to the absolute path of the compiled CLI. From the distribution checkout with the npm cache provisioned, run `dunst test:kits --language typescript`. It installs a disposable sample, exercises the application and checks each policy failure, including the collision fixtures.

## Layout map

One runtime: `src/`, no `src/shared/`. Cross folders only through edge files, using `#src/*` with the `.ts` extension: `import { routes } from "#src/registry.ts"`.

| Noun                        | Place                                                         | Job                                                     | Writes              | Allowed imports                          |
| --------------------------- | ------------------------------------------------------------- | ------------------------------------------------------- | ------------------- | ---------------------------------------- |
| Entry file                  | `src/index.ts`                                                | Start server with registry                              | none                | `src/registry.ts`, clients               |
| Registry                    | `src/registry.ts`                                             | Generated route list                                    | none                | features                                 |
| Feature                     | `src/features/<name>/`                                        | Product work: <fill-features>                           | none                | own files, features, clients, primitives |
| Reserved file               | `src/features/<name>/route.ts`                                | Export `routes`                                         | as feature          | as feature                               |
| Client `<fill-store-owner>` | `src/client/<fill-store-owner>/`                              | Sole writer                                             | `<fill-store-file>` | own files, clients, primitives           |
| Primitives                  | `src/primitives/`                                             | Stateless, independent of features and external systems | none                | own files                                |
| Edge file                   | `index.ts` at every depth in features, clients and primitives | Public interface                                        | as folder           | as folder                                |
| Inner module                | Nested folder in those layers                                 | Concept with its own `index.ts`                         | as parent           | own files, parent's imports              |
| Tooling                     | `tools/`, `rules/`, root configs                              | Compiled gates, generator and fixtures                 | none                | outside `src/`                           |

## Placement order

First match for new or moved code:

1. Stateless and independent of features and external systems: `src/primitives/`.
2. Writes a durable value or knows an external system: its existing owner in `src/client/`.
3. Concept with its own interface: a module with its tests inside.

Keep the rest in its feature. Export the public interface from the edge file.

## Folder rule

Unless exempt, turn oversized files into folders named for their concepts. Export through `index.ts` and apply placement order to the parts. Never add siblings like `store-utils.ts`. Group wide folders by concept the same way.

## Adding a feature

Export `routes` from `src/features/<name>/route.ts`. In `src/features/<name>/index.ts` write `export { routes } from "./route.ts";`. Run `dunst registry`. Never edit `src/registry.ts` by hand.

## Rules and their gates

| Rule                                                        | Gate                                                    |
| ----------------------------------------------------------- | ------------------------------------------------------- |
| Formatting                                                  | `oxfmt --check`                                         |
| All stable ceiling rules                                    | `oxlint`, `ceiling.json` and `typescript.json`                     |
| Strictest compiler options                                  | `oxlint` with `typeCheck`, codes `typescript(TS…)`      |
| ≤5,000 tokens/file (`ceil(bytes / 4)`)                      | `dunst file-size size-limits.txt`                 |
| ≤20 entries/folder                                          | `dunst width size-limits.txt src`                 |
| Only mapped paths, imports and edge access in `src/`        | `depcruise src`                                         |
| Banned APIs only in owners                                  | `typescript.json` owners and operations                               |
| `import.meta.env` only in `src/client/<fill-config-owner>/` | `ast-grep scan --rule rules/no-import-meta-env.yml src` |
| No source comments                                          | `ast-grep scan --rule rules/no-comments.yml src`        |
| Registry matches reserved files                             | `dunst registry --check`                         |
| No expired exceptions                                       | `dunst gates`   |
| Markdown only in `markdown-paths.txt` paths                 | `dunst markdown markdown-paths.txt`               |
| No import cycles                                            | `depcruise src`: `no-circular`                          |
| Each fixture fails with the expected message                | `dunst test:kits --language typescript`                     |

Dependency-cruiser enforces the map with `folders-by-row`, `root-files`, `root-files-orphan`, `root-imports`, `feature-imports`, `client-imports`, `primitives-imports` and `edge-file`.

## Lint and ownership

`ceiling.json` records the Cloudflare 0.2.0 preset resolved by Oxlint 1.96.0, with the strict TypeScript overrides and the vendored plugins. Blood adds the ownership rules and the five collision decisions tested under `templates/fixtures/typescript/collisions` in the distribution. Named exports win over default exports. Top-level await and async functions are allowed. Separate type imports avoid a conflict with the type-only import rule.

Node modules are allowed because the owners control storage, configuration and HTTP. The size gate replaces line and statement limits. Set `usesEffect` for an Effect project. Only enable `approveSchemaStruct` with approval to call `Schema.Struct` without `new`. Keep `one-var` set to `never` so declarations can stay next to their guards.

TypeDoc 0.28.20 extracts the public store API. Its workspace uses TypeScript 6.0.3 for compatibility. The application uses TypeScript 7.0.2. Keep SQLite drivers and file handles private. Export operations instead.

For a scoped exception, add an entry to `typescript.json` under `exemptions`. Set `file` to one exact source path, `owners` to the client names whose bans it may bypass, and `offs` to the approved lint rules. End `reason` with `until YYYY-MM-DD`.

## Rules that need judgment

- Parse incoming data with a schema. Trust the type inside.
- Give each new external system or durable value a client. Name its operation in `typescript.json`.
- Test observable behavior through program or client interfaces.
- For `React Hook "use"` on an Effect service, use `yield* <Service>` inside `Effect.gen`.
- Give exceptions a reason and an `until` date at most 90 days out.
