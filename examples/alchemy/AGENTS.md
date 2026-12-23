# Alchemy reference

Put Node 26.15.1, pnpm 12.30.1 and the native `dunst` executable on PATH. Keep the three files under `patches/` when copying this directory.

1. Run `dunst prepare` to install the locked dependencies. Use `dunst prepare --offline` after provisioning the local store.
2. Run `dunst gates` for the import and type checks.
3. Run `dunst check:cold` before committing. Expect the boundary fixture and all Node tests to pass, including both buyer orders and Domain.Verify. The tests use a local shop and a scripted buyer.

## Learning more about Effect

This repo uses Effect. Before writing any Effect code, read `node_modules/effect/AGENTS.md` completely. Follow its links as needed. For APIs and concepts it doesn't cover, search `node_modules/effect/src`.

Use the copy of Effect resolved by the package you're editing. If either path is missing after installation, flag the gap and look for the guide or source for that exact version.
