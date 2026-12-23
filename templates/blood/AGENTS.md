# Shop

```text
dunst prepare        check the Blood 0.0.19 toolchain and fetch locked packages
blood check          type-check; run it before any --frozen command
blood lint --frozen
blood test --frozen
dunst lint           architecture rules; --fix regenerates src/app/registry.blood
blood build app.main --release --frozen -o shop
```

CI runs all of these. They must pass before a commit.

## Where code goes

- `src/features/<name>/command.blood`: one command. Export only `run`, with checkout's signature. Copy `checkout/`, including its test.
- `src/client/inventory`: the contract, with receipts and typed failures. No host access.
- `src/client/inventory_file`: the only code that touches the stock file.
- `src/app`: arguments, live providers and the generated dispatch.

## Rules that need judgment

- Reserve with one `inventory.Stock.reserve` call per order. Do not read the stock file to decide.
- Publication happens at the rename. A lost reply can mean the sale committed, so read the state back through the owner.
- Keep the model in `model_tests.blood` independent of the implementation. When the domain changes, review both, and keep a mutant that must fail.
- List every proof and interface test in `required-tests.txt`.
- When a file grows too large, split it by concept.
- A `size-limits.txt` exception needs a reason, a maintainer's approval and an `until` date within 90 days.
