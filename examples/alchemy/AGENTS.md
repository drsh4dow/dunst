# Alchemy reference

A small shop on Alchemy and Effect. Copy the directory with its `patches/`.

```text
dunst prepare        install the locked dependencies
pnpm run test        run the tests against a local shop and a scripted buyer
pnpm run check       everything CI runs
```

Boundaries between `packages/domain`, `packages/server` and `packages/web` live in `.dependency-cruiser.json`.

## Learning more about Effect

This repo uses Effect. Before writing any Effect code, read `node_modules/effect/AGENTS.md` completely. Follow its links as needed. For APIs and concepts it doesn't cover, search `node_modules/effect/src`.

Use the copy of Effect resolved by the package you're editing. If either path is missing after installation, flag the gap and look for the guide or source for that exact version.
