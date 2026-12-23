# Install and update Dunst

## Use the agent skills

Copy the complete reviewed `skills/dunst/` or `skills/dunstify/` directory into your agent's private skills directory, outside the application. Keep `framework/` with each. Record the full Git commit and the installed bundle's `VERSION`. Compare the CLI source digest and interface version separately with the trusted `distribution.tsv` manifest. [Bootstrap](adoption/workspace.md#bootstrap-without-dunst) in a writable private copy.

- [dunst](skills/dunst/SKILL.md) can run automatically for design and review. Ask "Where should import retries live?" Expect one owner, a retry limit, and an operation that hides retries.
- [dunstify](skills/dunstify/SKILL.md) runs only on request. It needs Git, isolated worktrees, independent workers, and the selected stack's tools. Without those, follow [manual adoption](adoption/gates.md).

Installation grants no permission to edit a project. For a new project ask "Dunstify create: Build an inventory CLI with checkout". Expect a [Blood proposal](adoption/blood.md) on an eligible host, then a stop for approval. For existing code ask "Dunstify migrate: Adopt this Python app without changing its behavior". Expect a map, proposed gates, and behavior checks in Python before approval.

## Maintain an adopted project

Ask [dunstify maintain](skills/dunstify/maintain.md) to "Compare our import gates with the last approved layout. Leave upstream updates out." Expect a missing gate to be named even if the remaining checks pass. If nothing drifted, expect no edits.

For an update, supply both reviewed sources. Ask "Compare our adopted gates with this reviewed bundle. Propose ports that preserve local rules." Resolve unknown origins and overlapping edits explicitly. Approve the scope before repairs, ports, or pin changes.

## Apply a kit

### Get the files

Use a reviewed checkout, a [verified snapshot](#install-or-verify-a-snapshot), or a standalone `dunstify/framework/`. Build the CLI in a [private copy](adoption/workspace.md#bootstrap-without-dunst). Run apply from that distribution root. Substitute absolute paths for placeholders.

### Copy the kit

For an existing project, [pin behavior](adoption/pins.md) and [compare checks](adoption/gates.md) in a clean copy before adoption. For a new sample, create an empty Git root outside the distribution. Run one apply command per root:

```text
git init <target>
dunst kit apply <target> --language blood --sample
```

Choose `blood`, `typescript`, `python`, or `rust` explicitly. Missing language, conflicting installed kit, non-root directory, or an escaping destination symlink must fail before writing. The interactive default never applies to automation.

Omit `--sample` to supply your own names and owners. Replace all `<fill-…>` values using the approved layout. Review kept files, including dotfiles, arrays, and commented JSON. Reconcile conflicts by hand. For TypeScript with Effect, merge [project instructions](adoption/effect.md#project-instructions). Regenerate registries. Do not overwrite edits or use reapplication as an upgrade.

### Check the standalone sample

Remove access to the distribution. In the target, rebuild from its own locked `tools/dunst/` with the offline recipe. Select that local binary. At the target root run:

```text
dunst prepare --offline
dunst registry
dunst registry --check
dunst check:cold
```

Provision target dependencies before disconnecting. For a first connected preparation use `dunst prepare`. Follow the selected guide:

- [Blood](adoption/blood.md): seed one book and check receipt, shortage, and restart.
- [TypeScript](adoption/typescript.md), [links-api fills](templates/fixtures/typescript/sample-fills.json): run `node --test src/links-api.test.ts`. Expect all four tests to pass.
- [Python](adoption/python.md), [tallies fills](templates/fixtures/python/sample-fills.json): run `.venv/bin/python -m app tally book` twice in a clean sample. Expect `book: 1`, then `book: 2`.
- [Rust](adoption/rust.md), [notes fills](templates/fixtures/rust/sample-fills.json): run `cargo run --locked -- notes.txt add book`, then `cargo run --locked -- notes.txt list`. Expect `book`.

Restore distribution access. Edit a sample file and save its bytes. Repeat the original apply. Require exit zero and byte-identical edits.

## Install or verify a snapshot

In a trusted local Git checkout, use a reviewed 40-character lowercase commit SHA and a private cache outside the application:

```text
git rev-parse HEAD
dunst install <pin> <cache>
```

Expect the verified snapshot path. Repeat offline, including two concurrent calls for the same pin. Both must return the same complete tree. Each install verifies paths, modes, and bytes against raw Git objects, even on cache hits. One atomic rename publishes verified staging data. Do not edit snapshots or install dependencies in them.

Reject missing objects, unsafe paths, or altered bytes or modes. Investigate failed verification before retrying. This requires trusted storage and a trusted source. Verification cannot authenticate approval or exclude writers with your privileges.

## Upgrade and roll back deliberately

1. Save local changes independently. Install the reviewed next pin alongside the old snapshot with `dunst install <next-pin> <cache>`. Compare `git --no-replace-objects diff <old-pin> <next-pin> -- tools/dunst templates adoption skills` in the source checkout.
2. Compare both versions with the project. Resolve conflicts with the owner. Port only approved changes in a clean worktree. Keep the version change separate from local customizations. Rebuild the executable with its source, lock, registry, and policy. Compare behavior pins and run `dunst check:cold`.
3. To roll back an approved update, use `git revert --no-edit <update-commit>` on the project branch. Revert only update commits, newest first. Restore any changed skill from its prior reviewed copy. Rebuild the prior CLI, select it, and compare its identity with the prior manifest. Repeat the cold check and pin comparisons. Verify the saved local edits byte for byte.
