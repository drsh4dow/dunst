# <fill-repo-name>

```text
dunst prepare        install dependencies
pnpm run dev         run the app and restart on change
pnpm run test        run the tests
pnpm run check       everything CI runs; must pass before a commit
dunst lint --fix     regenerate src/registry.ts after adding or removing a feature
```

## Where code goes

Take the first match:

1. `src/primitives/<name>/`: stateless, and knows no feature, client or outside system.
2. `src/client/<name>/`: writes a durable value or talks to an outside system. One client owns each. Export operations, never a file or database handle.
3. `src/features/<name>/`: everything else. `route.ts` exports `routes`; `index.ts` re-exports it.

Every folder's public interface is its `index.ts`. Import other folders only through it, as `#src/client/<name>/index.ts`. Copy the nearest existing feature.

## Rules that need judgment

- Parse incoming data with a schema at the edge and trust the type inside.
- Give a new outside system its own client and name its operation in `ownership.ts`.
- Test through a client, a feature or the running program. List the file in `required-tests.txt`.
- When a file grows too large, make it a folder named for its concept. Do not add `-utils` siblings.
- An exemption in `ownership.ts` names one file, the approving maintainer in `approvedBy`, a reason and an `until` date within 90 days.
- Do not contort code to satisfy a lint rule. Report the rule and the code instead.
