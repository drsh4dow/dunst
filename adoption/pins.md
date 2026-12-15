# Pin observable behavior

Use [behavior pins](../SPECIFICATION.md#adoption-mechanisms) to catch changes in what a program stores, sends or prints. [`scripts/pin.ts`](../scripts/pin.ts) runs scenarios with Bun against programs in any language. It checks only the steps you include. Cover failures and previously stored data as well as successful requests.

**Review scenarios before running them.** They execute shell commands with your environment. Use isolated test data and keep secrets out of commands and recorded output. Reserve `pins/` for migration artifacts: [budget cleanup](gates.md#the-baseline) deletes the entire directory.

## The two commands

Set `DUNST` to the absolute path of a [Dunst checkout](../DISTRIBUTION.md#get-the-files), a verified snapshot or the installed `dunstify` skill’s `framework/` directory. You don’t need to install a kit.

Write a [scenario](#the-scenario) such as `pins/links.scenario`. From your project root, before your first edit:

```sh
bun "$DUNST/scripts/pin.ts" record pins/links.scenario
bun "$DUNST/scripts/pin.ts" compare pins/links.scenario
```

`record` writes `pins/links.pin`, replacing the required `.scenario` suffix with `.pin`. Compare immediately on unchanged code to catch nondeterminism. Commit the scenario and pin together. Run `compare` again after combining changes.

- **Exit 0:** the output matches byte for byte.
- **Exit 1 on a difference:** use the first differing line, column and step in [the pin](#the-pin) to find the cause. Restore the recorded behavior. **Record again only for a change the user approved.**

## The scenario

For a service that accepts JSON in a text request body:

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

Use one setting or step per line. Empty lines are skipped. Invalid syntax fails with the file and line number. All relative paths, including the scenario path, and both `serve` and `run` commands resolve from the repository root.

**Settings** apply to the whole scenario:

- `env NAME=value` sets a variable for `serve` and all `run` commands.
- `serve <url> <command>` starts `exec <command>` once, polls the URL for a response (10-second startup deadline) and stops the program after the steps. Use at most one `serve` line.
- `header <name>` records that response header or `absent` on every `http` step.
- `mask <regex>` replaces matches in observed values with `{masked}`. See [Masks](#masks).

**Steps** run in order. Include at least one:

- `http <METHOD> </path> [<body>]` requires `serve`. It sends a request to the service and records status, selected headers and body.
- `run <command>` executes `sh -c` and records the exit code and stdout. Stderr goes to the terminal, unpinned. To observe a database, try `run sqlite3 "{dir}/app.db" 'select * from links order by id'`.
- `read <path>` records the file's bytes or `missing`.

In `env`, `serve`, `http`, `run` and `read`, `{port}` becomes a free port and `{dir}` a fresh empty directory. Direct every write into `{dir}`. The tool removes it after the run. Non-UTF-8 output stops the run.

## Masks

The tool restores `{dir}` and `{port}` in pinned values and normalizes nothing else by default. If unchanged code still produces different values, mask only generated IDs and clock times. `compare` never checks a masked byte.

Each mask is a JavaScript regular expression. The tool combines them into one pattern with flags `gu` and applies it after restoring the placeholders. Masks affect header values, bodies, stdout and file bytes, never statuses or exit codes.

## The pin

Each step starts with `step <n>: <scenario line>`, followed by its `status`, `header`, `body`, `exit`, `stdout`, `bytes` or `missing` lines. Text values are JSON strings. The line and column from `compare` refer to this file.
