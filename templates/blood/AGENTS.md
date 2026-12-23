# Shop

Run commands at the workspace root on Linux x86-64. Use Blood 0.0.19
`#5e13f0cd` with store `#c0ae8ad1`, Dunst 1.0.0 and its
`dunst-blood-fmt/1` formatter. The lock pins verify 0.1.0 for tests.
Run `dunst prepare` once. Use `dunst prepare --offline` with provisioned inputs.
When changing package boundaries, read [CODING_STANDARDS.md](CODING_STANDARDS.md).

## Add an order command

1. Copy `src/features/checkout/` to `src/features/bulk/`. Rename the namespace
   and test description. Keep the two reserved files `command.blood` and
   `command_tests.blood`. The folder name selects the command. Use lowercase
   letters, digits and underscores, starting with a letter, up to 64 bytes.
   The fixture commands `seed` and `stock` belong to the entry.
2. Export only `run` with checkout's signature. Call
   `inventory.Stock.reserve(item, quantity)?` once per order. Keep host access
   and grants out of the feature. Test the receipt and typed failures with a
   local layer. Only `inventory_file.Live` can publish a reservation.
3. Run `dunst registry` then `dunst registry --check`. The generator sorts
   the command files. Only the new command, its test and
   `src/app/registry.blood` should change. Regenerate after removing a command.
4. Run `dunst fmt --check`, `dunst gates` and `dunst check:cold`. Fix drift with
   `dunst fmt`. Confirm both commands work against the same stock.

## Verify the sample

Run these direct checks with an empty private directory available for tests:

```text
blood check
blood lint --frozen
BLOOD_NO_VERDICT_CACHE=1 blood test --frozen --show-output
blood build app.main --release --frozen -o shop
```

In a fresh private working directory, use the absolute path of the built
`shop`. Run `shop seed book 1` once. Run `shop checkout book 1` twice. Expect
`receipt book 1 remaining 0` and then `shortage book 0` on stderr with exit 2.
Expect `shop stock book` to print `stock book 0`. Use quantities 1 through
100 inclusive. Invalid quantities and unavailable storage exit 1. A second
seed refuses to replace existing stock.

After adding bulk, seed another fresh directory. Start `shop checkout book 1`
and `shop bulk book 1` concurrently there. Expect one receipt and one shortage.
Restart with `shop stock book` and expect zero.

For crash tests use a fresh directory per case. Seed one book. Run
`shop stop-before book 1` or `shop stop-after book 1`. When `.shop-paused`
contains `before` or `after`, send SIGKILL to that process before the 30-second
pause expires. Restart with `shop stock book`. Expect one before publication
and zero after. Retry checkout. Only the before case should issue a receipt.
Both directories should now report zero. The owner locks the working
directory for reads and writes. It reads only `.shop-stock`, never a stranded
`.shop-next`. Use a local filesystem with advisory locks and atomic rename.

From the Dunst source checkout, set `DUNST_BIN` to the absolute CLI path and
`TMPDIR` to a private directory. Run `dunst test:inventory` for the automated
bulk, registry, race and crash fixtures.

## Review the inventory proof

The independent model starts with one unit, zero sales and no interruption.
Each buyer, checkout or bulk, can receive a reply or lose it immediately before
or after publication. Every state offers all six attempts. Offering the same
buyer after an interruption represents a retry. Zero stock refuses all offers.
Before publication the unit survives. Publication consumes it even if the
reply is lost.

Require the following cases under `inventory_file`:

- `inventory conservation`: stock plus sales equals one.
- `inventory single sale`: at most one sale.
- `inventory implementation conformance`: compare the live reservation decision
  and refusals with every reachable offer. Check receipts with `refine_out`.
- `inventory double sale mutant`: both safety checks must report a violation
  with a replayable two-attempt witness.

Both safety graphs must exhaust six states and 18 accepted edges within
16 states. Require interruption on both sides of publication for both buyers.
A bounded verdict fails. The model assumes serialized decisions and atomic
publication. It does not prove OS behavior or guarantee that a reply arrives.
