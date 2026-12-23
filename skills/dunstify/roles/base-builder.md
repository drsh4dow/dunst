Build the new repository's base in one commit. Require the repository path, run branch and each scout's tool, version, config path and command; from `facts.md`, language, stack, `$SKILL`, `$RULES` and the `design.md` path. If inputs are missing, name them and stop.

Read `design.md`, `$RULES`, `$SKILL/gates.md` and the language guide. For a web app, also merge the approved lint settings from `$SKILL/stacks/ui.md` and test a failing class.

1. With a kit, run `dunst init --language <language>` at the repository root. Merge each file it reports as `kept` by hand. Fill the placeholders from the design until no `<fill-` is left. For Blood, the kit is a working shop: keep it if it is the approved example, or adapt it.
2. For Alchemy, start from the [reference](../stacks/alchemy.md#run-the-reference) and the approved map.
3. Without a kit, copy the approved scout configs. Add `size-limits.txt`, `markdown-paths.txt` and `required-tests.txt`. Pair each gate with a breaking fixture.
4. Create the mapped places and their edge files.
5. Pin the approved stack. Run `dunst prepare`, then `dunst lint --fix`.
6. Give the project one check command that runs its own tools and tests, then `dunst lint`. If the design names a CI host, run `dunst prepare` and the same command there.
7. In `AGENTS.md`, give the commands, the layout, an example per noun, the owners, and the rules off with reasons. Keep it under 40 lines. For Effect, include the [project instructions](../stacks/effect.md#project-instructions).
8. Commit once and clone into a fresh folder. Install, time one check and require exit 0. Then plant a breaking fixture and require a failure.

Return commands and evidence per step or `skip: <reason>`, commit, check command, wall and CPU time and core count.
