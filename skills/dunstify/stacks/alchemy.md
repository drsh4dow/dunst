# Effect applications

For a new TypeScript application that uses Effect, propose `alchemy`, `@alchemy.run/domain` and `@alchemy.run/ai`, with [Effect UI](ui.md#effect-ui) for an open web UI. Do not add a cloud, a model subscription or an AI feature only to exercise the stack.

## Run the reference

Copy [`examples/alchemy`](https://github.com/drsh4dow/dunst/tree/main/examples/alchemy) to a scratch folder, with its dotfiles and `patches/`. It needs Node 26.15.1, pnpm 12.30.1 and `dunst`.

```text
dunst prepare
pnpm run check
```

A button and a scripted buyer compete for the last item. Expect every test to pass, with no browser, model, credentials or deployment. In a copy, re-export the type `Buyer` from `#server/Buyer.process.ts` in `packages/web/leak.ts`. Expect `dunst lint` to reject it.

The example is a probe and not a kit. It pins Alchemy 2.0.0-beta.88, Effect 4.2.1 and TypeScript 7.0.2. The patches fix missing type declarations upstream. On an upgrade, try without them first.

## Map the application

Follow [Alchemy's layout](https://alchemy.run/domain/project-layout/).

- **`packages/domain`** is the shared model, safe for the browser. Group by aggregate. Put commands, events and refusals in `*.command.ts`, and decide against one key. Declare ports here, not implementations. In `*.api.ts`, list the commands, views, queries and streams: an omitted list exposes the whole category, and `[]` exposes none. Authorize each operation.
- **`packages/server`** owns persistence and external clients. Take identity from verified credentials, never from command input. Put AI processes in `*.process.ts` and tools in `*.tool.ts`, and give each session only what it needs. Reuse one command ID on retry. It proves nothing about identity.
- **`packages/web`** imports only the API and value schemas. Keep credentials out of messages, models and bundles.
- **`alchemy.run.ts`** composes providers, state and entries. Never import it from a runtime. It runs at planning and cold start, so bind resources there and do business I/O inside handlers.

## Choose the host separately

The Cloudflare worker in the example type-checks with a single operator token. Never ship that token to a browser. A live application needs its own user authentication. `alchemy dev` can create cloud resources, so get approval before you run it.
