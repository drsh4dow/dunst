Build the new repo's base in one commit. Require repo path, run branch and each scout's tool, version, config path and command; from `facts.md`, language, stack, kit path if applicable, `$DUNST` and `design.md` path. If inputs are missing, name them and stop.

Read `design.md`, layout and gates in `$DUNST/SPECIFICATION.md` and `$DUNST/adoption/gates.md`. For web apps, merge the approved UI lint settings from `$DUNST/adoption/ui.md` and test a failing class even with a kit.

1. With a kit, run `dunst kit apply <repo> --language <language>` from the trusted distribution root. Reconcile existing files without overwriting edits. Use `--sample` for the approved sample only. Fill other placeholders per design and language guide. Require no `<fill-` left.
2. For Alchemy, adapt the single-runtime kit to the [approved map](../framework/adoption/alchemy.md#map-the-application). Test forbidden imports and phase errors.
3. Without a kit, include the locked `tools/dunst/` workspace and bootstrap registry, size limits, and Markdown list. Copy approved declarative scout configs. Pair each gate with a breaking fixture.
4. Complete mapped places and edge files. Verify against a source root listing.
5. Pin the approved stack. Rebuild the project CLI and select that binary. Run `dunst prepare` before `dunst registry` for generated entries.
6. Apply the [workspace design](../framework/adoption/workspace.md). Stage lockfiles and test coverage negatives. Require passing scout commands, gates and gate tests, then a failing gate with a breaking fixture in place.
7. If the design names a CI host, add one noninteractive job with direct commands for the locked bootstrap, `dunst prepare`, and `dunst check:cold`.
8. In `CODING_STANDARDS.md` put the map, first-feature exemplars by noun, bans, rules off with reasons, proof obligations, and named recovery tests. For Blood, document the reserved filenames, service needs, grants, writer, and registry command. In `AGENTS.md` give the public gates and check commands and when to read `CODING_STANDARDS.md`. For TypeScript with Effect, include and verify the [Effect project instructions](../framework/adoption/effect.md#project-instructions). List both for Markdown and verify it passes.
9. Commit once, clone into a fresh folder, install and time one check. Require exit 0.

Return commands and evidence per step or `skip: <reason>`, commit, check command, wall and CPU time and machine core count.
