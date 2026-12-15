# Copy scan

Identify the modules and paths under review. Scan the **whole source root**: the original of a new copy may be outside the diff.

1. Compare top-level declarations with the same name in different modules. Read similar definitions even when they are too short for token matching.
2. Run the [specification's token scan](../SPECIFICATION.md#deep-modules-locality-and-the-deletion-test), for example:

   ```sh
   report=$(mktemp -d)
   npx jscpd@5.4.3 --min-tokens 30 --min-lines 0 --reporters json --output "$report" src
   ```

   `--min-lines 0` prevents the tool's separate line threshold from hiding short but token-heavy clones. Read the `duplicates` array in `$report/jscpd-report.json`.

3. Keep pairs with **either** side in the changed paths. Discard import-only matches and pairs within a module. Read both sides. Should they change together because they implement the same rule, or do they just share syntax?

For each real copy, choose one owner by the [placement order](../SPECIFICATION.md#placement-order) and redirect the callers. Report the two sites and their new home, or why the apparent copies belong apart.
