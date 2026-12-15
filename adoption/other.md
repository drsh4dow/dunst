# Adopting Dunst in another language

Use the [porting and conformance checklist](../SPECIFICATION.md#porting-and-conformance-checklist) on a small real project. Test the installed tools, not just their documented options.

## Source root and edge file

- **Map build units to the [layout](../SPECIFICATION.md#layout-map-and-allowed-imports).** If each build module has a source root, a runtime directory can group modules. A feature can be one module with its public declarations as the edge.
- **Try a move.** Identify the file that makes a folder importable. If imports name packages, rename the package in its importers and check package dependencies rather than filenames.
- **Add an undeclared file.** Did the compiler, formatter and linter read it? An undeclared Rust module can pass formatting and lint checks unseen. A list of module declarations is itself a registry.
- **Check discovery.** Verify the compiler or bundler types every matching file and inspect the resulting import graph. A dynamic loader may expose only the parent package. For a [generated registry](../SPECIFICATION.md#discovery-and-registries), format via stdin before comparing with the checked-in file.

## Ceiling

Find the all-rules switch, list installed rules and print effective settings for a source file. Check internal plugin switches too. Compare strict type checkers on the same source. Match line, statement, parameter, complexity and nesting rules separately to the [ledger](../SPECIFICATION.md#lint-ceiling-and-ledger).

## Known collisions

Use the linter's list of formatter conflicts and opposing rules as candidates. [Test each spelling](gates.md#the-ceiling) with the pinned tools.

## Boundaries

Prefer a resolved import graph. Otherwise try one package per runtime, compiler visibility and ast-grep for the remaining restrictions. Test a private import three folders deep, an allowed import through the edge file, a cycle and a cross-runtime type import. Verify the tools scanned each fixture.

## Bans

Try the linter's banned-API setting with a custom message. If it can't express the scope, use one ast-grep rule per API excluding only its owner. Test aliases and re-exports before relying on name matches. See [ban coverage](../SPECIFICATION.md#bans) and [fixture design](gates.md#messages-and-fixtures).

## Comment check

Inspect line, block and documentation forms separately. Substitute the language and its syntax:

```sh
ast-grep run --pattern '// x' --lang <language> --debug-query=cst .
```

Look for multiple comment node kinds, bare string statements and documentation attributes. Adapt a [kit rule](gates.md#the-comment-check) and test required tool lines as well as violations.

## Baseline

Try native baselines for both the linter and type checker. Add a violation outside the diff, then fix an old one. Verify both the new finding and the stale allowance fail. For uncovered tools, implement the [budget workflow](gates.md#the-baseline) in the project's language using machine-readable output. Distinguish a failed tool from an empty report.

## Dead code

Link to the exact scope of the tool's guarantee, as in the [Vulture example](python.md#dead-code). A confidence score alone doesn't meet the [dead code criterion](../SPECIFICATION.md#subtraction).

## Check command

Use the project's task runner or a common one for the language. Run the [portable scripts](gates.md#portable-scripts) at the repository root. Verify that intermediate failures reach the caller and that the tests include the gate self-tests.
