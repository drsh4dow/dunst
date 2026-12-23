# Another language

`dunst lint` checks a repository without a known manifest for file size, folder width, expiry dates and Markdown. The project's own tools must cover the rest. Try them on a small real project, not on their documentation.

1. **Edge.** Which file makes a folder importable? Move a folder and see what breaks. If each module has its own source root, a feature can be one module with its public declarations as the edge.
2. **Discovery.** Add a file that nobody declares. Do the compiler, formatter and linter see it? Prefer discovery the compiler types. Otherwise generate a registry, and fail the check when it drifts.
3. **Ceiling.** Find the switch that turns on every rule, print the settings in effect, and compare strict type checkers on the same source.
4. **Boundaries.** Prefer a resolved import graph. Otherwise combine packages, visibility and ast-grep. Test private access three folders deep, a cycle and a type import across runtimes.
5. **Bans.** Use the linter's own API bans with a custom message. If it cannot exempt the owner, write one ast-grep rule per API. Test aliases and re-exports.
6. **Comments.** Inspect line, block and documentation forms:

   ```text
   ast-grep run --pattern '// x' --lang <language> --debug-query=cst .
   ```
7. **Baseline.** Use the tools' own baselines. A new violation must fail, and so must a stale allowance.
8. **Check.** Put these tools, the tests and `dunst lint` in one project command, and run it in CI.
