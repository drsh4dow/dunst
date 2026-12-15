Build the new repo's base in one commit. Require repo path, run branch and each scout's tool, version, config path and command; from `facts.md`, language, stack, kit path if applicable, `$DUNST` and `design.md` path. If inputs are missing, name them and stop.

Read `design.md`, layout and gates in `$DUNST/SPECIFICATION.md` and `$DUNST/adoption/gates.md`. For web apps, merge the approved UI lint settings from `$DUNST/adoption/ui.md` and test a failing class even with a kit.

1. Create every mapped place with its edge file. Verify against a source root listing.
2. Declare the approved stack versions in the manifest. Require install exit 0 and stage the lockfile.
3. **With a kit**, run `bun "$DUNST/scripts/kit.ts" <language> <repo>`. Reconcile `kept` files, regenerate registries instead of editing them and fill placeholders per design and language guide. For Alchemy, adapt the single-runtime kit to the [approved map](../framework/adoption/alchemy.md#map-the-application). Test forbidden imports and phase errors; don't replace the kit with the example. Require no `<fill-` left and passing kit gate tests. Skip to step 7.
4. Copy `file-size.sh`, `width.sh`, `expiry.sh` and `markdown.sh` from `$DUNST/scripts/` into `tools/`. Put `size-limits.txt` and `markdown-paths.txt` at repo root. Keep a breaking fixture per script and a test expecting nonzero exit.
5. Copy scouts' configs from scratch to their repo paths. Require each scout command to exit 0 on the tree.
6. Add one task-runner check covering every required gate cheapest first. Require exit 0, then nonzero with a script fixture copied into the tree.
7. If the design names a CI host, add one job installing and running the exact check command.
8. In `CODING_STANDARDS.md` put the map, first-feature exemplars by noun, bans and rules off with reasons. In `AGENTS.md` give the check command and when to read `CODING_STANDARDS.md`. List both for Markdown and verify it passes.
9. Commit once, clone into a fresh folder, install and time one check. Require exit 0.

Return commands and evidence per step or `skip: <reason>`, commit, check command, wall and CPU time and machine core count.
