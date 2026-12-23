# Verify distribution and language kits

## Distribution

1. Run `dunst build:skills` twice. Compare both bundles byte for byte. Run `dunst build:skills --check`. In separate copies, change a generated file, the reviewed digest, or the expected CLI version. Require `dunst test:scripts` to detect each mismatch.
2. Follow [offline install](../../../../DISTRIBUTION.md#install-or-verify-a-snapshot). Race two calls to the same cache and pin. Require one complete verified tree. Check cache hits against changed bytes, changed modes, unsafe paths, and missing objects. The publication mutant must fail before verification.
3. Exercise the [rollback fixture](../../../../DISTRIBUTION.md#upgrade-and-roll-back-deliberately) in `dunst test:scripts`. Require the local edit to survive both directions and the rebuilt source, lock, registry, policy, and executable to pass the restored cold check.

## Apply and disconnect

Use [the sample commands](../../../../DISTRIBUTION.md#apply-a-kit). For each of a checkout, verified snapshot, and standalone dunstify framework, use four distinct empty Git roots:

```text
dunst kit apply <shop-root> --language blood --sample
dunst kit apply <links-root> --language typescript --sample
dunst kit apply <tallies-root> --language python --sample
dunst kit apply <notes-root> --language rust --sample
```

Disconnect the distribution, bootstrap each local CLI offline, regenerate and cold-check, and run each smoke test. Restore the distribution. Repeat each apply over an edited sample and compare the edit byte for byte.

Run `dunst kit apply <empty-root>` with no language. Try a conflicting language, a subdirectory instead of a Git root, and a destination link outside the root separately. Each must exit nonzero without changing either location.

## Kit policies

Run `dunst test:kits`. Require the positive controls and targeted failures for stale registries, private imports, aliases of banned APIs, escaped handles, and inline suppressions. Match native discovery, format, strict types, lint, parser, and collision coverage. Include Python dead code and Rust dependency checks.

Run [the inventory checks](../../../../adoption/blood.md#check-the-owner) and [boundary negatives](../../../../adoption/blood.md#gates). For [budgets](../../../../adoption/gates.md#the-baseline), confirm rejection of increases and unrecorded decreases. Require a replayable increase mutant and restoration of raw gates at zero.

## Standalone Alchemy

Follow [the standalone recipe](../../../../adoption/alchemy.md#run-the-reference) without cloud credentials. Match the cold receipts to browser, interaction, domain, and server tests. Inspect the race for one committed unit, the retry result, and both stock rules. Require the type-only leak to fail specifically at `web-through-api`.
