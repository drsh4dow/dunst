# Shop project standards

## Package boundaries

| Package | Owns | May depend on |
| --- | --- | --- |
| `src/app` | Argument bounds, live providers and generated dispatch | Features, inventory and its live client |
| `src/features` | One directory and interface test per command | Inventory contract |
| `src/client/inventory` | `Stock.reserve`, receipts and typed failures | No host packages |
| `src/client/inventory_file` | Directory lock, stock record and recovery | Inventory contract, filesystem and clock |

Keep the contract and features free of host grants. Export only `run` from a
feature's `command.blood`. Keep helpers private. The entry supplies the live
layer with `provide`. A test can supply an in-memory layer for the same contract.
Never reopen another package's namespace.

## Reservation

Use one call to `inventory.Stock.reserve(item, quantity)` per order. Accept
quantities 1 through 100. The only available item is `book`. A shortage
reports the available quantity. An availability failure does not grant a sale.
Never read the stock file to decide whether to order.

The live client holds the directory lock across the read and replacement.
Publication takes effect when the rename succeeds. A lost reply may therefore
mean the sale committed. Read the durable state through the inventory owner.
Do not recover from a leftover staging file.

## Verification

Run `dunst registry` after adding or removing a command. Review changes to
`src/app/registry.blood` as generated output. Use `dunst gates` for static checks,
then `dunst check:cold` to repeat the proof and interface tests.

Review `dunst.tsv` with any change to a gate, task, dependency or test suite.
Review roles and the dispatch signature in `src/app/application.json`. The inventory proof obligations live in `src/client/inventory_file/model.tsv`. Compare them with the independent digest and case expectations in `src/app/proofs.json`.
Keep the model independent of the implementation. Verify both a successful
claim and a counterexample to its planted fault. If the domain, limits or
assumptions change, review the inventory against the model. Set `sha256` for
`inventory_file` in `src/app/proofs.json` to the SHA-256 of `model.tsv`. Then
set `proofs` in `src/app/application.json` to the SHA-256 of `src/app/proofs.json`.

Split files over 5,000 estimated tokens and folders with more than 20 entries.
Put approved exceptions in `size-limits.txt` with a path, limit, reason and
expiry within 90 days. Do not add inline suppressions.
