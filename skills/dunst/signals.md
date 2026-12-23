# Structural signals

A signal tells you where to look. Read the code and apply the deletion test before you move anything.

- **Single importer.** Only one file other than the folder's edge imports this one. Could that importer hide it?
- **Hub.** More than a third of the folder's production files import this one. Keep it shared.
- **Name-stem sibling.** `report-format` sits beside `report`. If it left only to fit the size cap, merge it or make `report/` a folder.
- **Concept count.** A file, its tests and its fixtures are one concept. The width rule still counts every entry.

Check that the import graph covers the files in question. In TypeScript, use `dependency-cruiser` with `--output-type json`.

## Copy scan

Scan the whole source root, because the original can sit outside the diff.

1. Compare top-level declarations that share a name across modules.
2. Find repeated blocks of 30 tokens or more:

   ```text
   npx jscpd@5.4.3 --min-tokens 30 --min-lines 0 --reporters json --output <report> src
   ```

   Without `--min-lines 0`, jscpd skips short, dense clones.
3. Read both sides. Does one rule have to change in both places, or is only the syntax alike?

Give a real copy one home by placement order. For the others, say why they stay apart.
