# Pin observable behavior

[Behavior pins](../SPECIFICATION.md#adoption-mechanisms) detect changes in stored, sent or printed output. Use the same native CLI for every language. Only scripted steps count: include failures and previously stored data alongside successes.

**Review scenarios first.** They run programs and read files with your privileges. Use only trusted executables and arguments. Keep secrets out of output. Retain pins through baseline cleanup.

## The two commands

[Build the native CLI](workspace.md#bootstrap-without-dunst). No kit required.

Write a [scenario](#the-scenario) such as `pins/links.scenario`. From the project root **before editing**:

```text
dunst pin record pins/links.scenario
dunst pin compare pins/links.scenario
```

`record` writes `pins/links.pin`, replacing the required `.scenario` suffix with `.pin`. Compare immediately to catch nondeterminism. Commit both files. Rerun `compare` after combining changes.

- **Exit 0:** byte-for-byte match.
- **Exit 1 on a difference:** use the first differing line, column and step in [the pin](#the-pin) to restore behavior. **Record again only for a user-approved change.**

## The scenario

Example service accepting JSON in a text body:

```text
env PORT={port}
env LINKS_FILE={dir}/links.json
serve http://localhost:{port} ./bin/links-server
header content-type
mask [0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
http POST /links {"url":"http://localhost:{port}/health"}
http GET /links
run ./bin/links export
read {dir}/links.json
```

One setting or step per line. Empty lines are skipped; syntax errors name file and line. Relative paths (including the scenario), `serve` and `run` resolve from the repository root.

**Settings** apply throughout:

- `env NAME=value` sets a variable for `serve` and every `run`.
- `serve <url> <command>` starts the loopback server once, polls for a response (10-second deadline) and stops the program afterward. At most one `serve` line.
- `header <name>` records that response header or `absent` per `http` step.
- `mask <regex>` replaces matches with `{masked}`. See [Masks](#masks).

**Steps** run in order. Include at least one:

- `http <METHOD> </path> [<body>]` requires `serve`. Records status, selected headers and body.
- `run <command>` uses direct arguments without a shell, recording exit code and stdout. Stderr goes to the terminal, unpinned.
- `read <path>` records file bytes or `missing`.

In `env`, `serve`, `http`, `run` and `read`, `{port}` becomes a free port and `{dir}` a fresh empty directory. Write only to `{dir}`; the tool removes it afterward. Non-UTF-8 output stops the run.

## Masks

By default only `{dir}` and `{port}` are restored in pinned values. If unchanged code still varies, mask only generated IDs and clock times. `compare` skips masked bytes.

After restoring placeholders, the tool applies all masks globally to header values, bodies, stdout and file bytes, never statuses or exit codes.

## The pin

Each `step <n>: <scenario line>` precedes its `status`, `header`, `body`, `exit`, `stdout`, `bytes` or `missing` lines. Text values are JSON strings. `compare` reports positions in this file.
