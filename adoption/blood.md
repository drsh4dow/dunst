# Blood

## Kit

Propose Blood for a new project with an open stack on Linux x86-64. A feature can need a typed service without permission to write files. The owner can check its decisions against a finite model. Blood is pre-alpha. If the project needs a different target, stable compatibility, or production security based on Blood's unaudited crypto or TLS, explain the limit and offer an alternative such as Rust. Keep explicit choices and existing stacks.

Show the design before writing to the target. After approval, [apply the kit](../DISTRIBUTION.md#apply-a-kit) with `--language blood --sample` for the inventory example. [Bootstrap](workspace.md) in `tools/dunst/`. Run application commands from the target root.

## Source root and edge file

Keep one `workspace.blood` and a `package.blood` per member. Group features together. Split members at permission boundaries.

| Place | Responsibility | Authority |
| --- | --- | --- |
| `src/app/main.blood` | Bound arguments, supply the live service with `provide`, dispatch, and render results | Host composition |
| `src/app/registry.blood` | Dispatch sorted names to typed feature entries | Generated, no manual edits |
| `src/features/checkout/command.blood` | Request a reservation through `inventory.Stock.reserve` | Needs `inventory.Stock`, no host grants |
| `src/client/inventory/edge.blood` | Define `Stock`, `Receipt`, `Shortage`, and `Unavailable` | No host grants |
| `src/client/inventory_file/edge.blood` | Serialize access, publish stock atomically, and recover | Only stock writer |

Reject unknown items and quantities outside 1 through 100 without writing. Keep the lock across read, decision, and publication. A caller must never have to synchronize a public read and write pair. Package permissions alone do not isolate a filesystem.

## Configure a different Blood application

Review `src/app/application.json` with the package manifests. Set `name` to the executable name and use that prefix for the Blood task IDs and build output in `dunst.tsv`. Set `contract` to the grant-free client package. List owners of modeled state in `live`. Use `adapters` for host integrations that own no modeled state, such as the CLI's process supervisor. Other client packages have no host permissions. Set `service` and `errors` to exported names on the contract. The last failure must accept a `reason: str` for unknown commands. Each argument has a name and kind. Arguments and results accept `str`, `u8`, `u64`, `bool`, `Vec<str>`, or a qualified contract type. Run `dunst registry` and review the generated signature.

By default, `src/features/<name>/command.blood` registers `<name>`. For a command family, add `routes.json` beside that file. List the exact public spellings as an array of strings, such as `["check", "check:cold"]`. This list replaces the folder name. The registry rejects duplicate spellings.

For every client model, review the full `model.tsv` independently of the discovered tests. In `src/app/proofs.json`, record the owner path relative to `src/client`, the SHA-256 of the reviewed file, and each exact test name and required stderr evidence. Include separate safety, conformance, and mutant claims. Cover each live package. Pin the SHA-256 of the reviewed `proofs.json` in the `proofs` field of `src/app/application.json`. Keep the corresponding files in the workspace inventory. Run `dunst prove` with verdict reuse disabled. Missing, extra, or changed models and claims must fail. Never refresh the pin from a failing run without reviewing the obligations.

## Run checkout

1. Run `dunst prepare`, `dunst registry`, `dunst registry --check`, and `dunst check:cold`.
2. Run `blood build app.main --release --frozen -o shop` in the application workspace. Put the resulting executable on `PATH`. Use a fresh private working directory per scenario. Stock belongs to that directory.
3. Run `shop seed book 1`. Expect `seeded book 1`. Try `shop checkout book 0` and `shop checkout book 101`. Both must fail. Expect `shop stock book` to print `stock book 1`.
4. Run `shop checkout book 1`. Expect `receipt book 1 remaining 0`. Repeat the command. Expect `shortage book 0` and exit 2. Restart with `shop stock book`. Expect `stock book 0`.

## Add bulk orders

Copy checkout to `src/features/bulk/command.blood`. Use the new namespace, the same typed service, and an adjacent `command_tests.blood` interface test for both a receipt and a shortage. Run `dunst registry` twice. Compare bytes and check the diff. Only this feature, its test, and generated output should change. Removing bulk in a copy must break `dunst registry --check` until regeneration.

Run the cold check and rebuild. Seed one book again in a fresh directory. Run `shop checkout book 1` and `shop bulk book 1` concurrently there in separate processes. Require one receipt, one shortage, and zero stock after restart.

## Check the owner

Set `BLOOD_NO_VERDICT_CACHE=1` and run `blood test --frozen` at the application root. With one unit, two buyers, interruption, and retry, require separate proofs of conservation, at most one sale, and implementation agreement. A double-sale mutant must yield a replayable violation.

Run `dunst test:inventory` from the Dunst checkout for the race and recovery cases. The test injects a filesystem layer into a disposable build. It stops checkout with SIGKILL immediately before or after the stock rename. On restart, expect one book before publication and zero after it. Only the first retry can succeed. The installed `shop` has no crash commands.

## Comment check

Inventory comments in application and test files. Check the [exemptions](../SPECIFICATION.md#subtraction) before moving a constraint to a type or test.

## Baseline

Follow the [budget lifecycle](gates.md#the-baseline) for migration. Do not baseline a missing model, grant violation, or compiler error.

## Gates

Run `dunst fmt --check` with `dunst-blood-fmt/1`, then `dunst gates` on the app and the CLI. A service call through its declared edge must pass. Introduce each violation separately: a cycle, a private reference three levels deep, a foreign namespace reopened, an undeclared dependency, a forbidden export, a feature grant, a direct host call, and an edge bypass between otherwise legal neighbors. Expect the offending reference and allowed edge. Test misformatting and an invalid untested entry separately. The cold check must catch both even when selected tests pass.
