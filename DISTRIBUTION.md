# Install and update Dunst

[Agent skills](#use-the-agent-skills) work independently without a checkout. [Kits](#apply-a-kit) add project-owned files and checks. [Verified snapshots](#install-or-verify-a-snapshot) reproduce a reviewed commit offline.

## Use the agent skills

Latest: [dunst](README.md#try-it-on-your-next-change) or [dunstify](README.md#adopt-dunst-across-a-project). To pin either, set `DUNST_SHA` to a reviewed commit’s full 40-character lowercase SHA:

```sh
npx skills add "drsh4dow/dunst@$DUNST_SHA" --skill dunst --gitignore
npx skills add "drsh4dow/dunst@$DUNST_SHA" --skill dunstify --gitignore
```

Add `--agent <name> --project` to select the agent and project scope explicitly. Commit `skills-lock.json` and ignore entries, not installed files (`--gitignore` excludes them from application checks). Restore with `npx skills install --frozen-lockfile`. To upgrade or roll back, pin another reviewed commit. Adopted files stay unchanged.

- **[dunst](skills/dunst/SKILL.md)** can run automatically. For “Where should import retries live?”, expect one owner, a retry limit and an operation hiding retries from callers.
- **[dunstify](skills/dunstify/SKILL.md)** requires Git, Bun, Node 26, stack tools, package access, isolated Git worktrees and independent workers. Invoke explicitly (“Use dunstify to migrate this repository”) and approve the design before changes. Installation never authorizes project changes.

If your agent can’t limit automatic invocation, register only `dunst` and open `dunstify/SKILL.md` manually. Without workers or worktrees, use [manual adoption](adoption/gates.md).

## Maintain an adopted project

Invoke [dunstify maintain](skills/dunstify/maintain.md) explicitly. For example:

> Dunstify maintain: check our import boundaries against the last approved layout. Leave upstream updates out.

> Dunstify maintain: compare our adopted gates with the reviewed bundle I just installed. Propose ports that preserve our local rules.

For an update, supply the target and, if available, the old version as [verified snapshots](#install-or-verify-a-snapshot) or trusted skill bundles. Without a known base, expect questions about differences, not an automatic merge. Maintenance runs your project's checks, reports when nothing needs changing and waits for approval before repairs, ports or pin changes.

## Apply a kit

### Get the files

Set `DUNST` to the absolute path of a checkout or [verified snapshot](#install-or-verify-a-snapshot). To clone outside your project:

```sh
git clone https://github.com/drsh4dow/dunst.git
DUNST="$PWD/dunst"
```

### 1. Copy the kit

**Existing project:** [record behavior](adoption/pins.md) and [compare checks](adoption/gates.md) first. Review scenarios before running them: they can read files and execute shell commands. Use a clean worktree; interruption can leave a partial copy. Set `app` to your Git root and run only the last line below.

**New project:** run all three lines. Substitute `python` or `rust` for `typescript` as needed.

```sh
app="$PWD/my-service"
git init -q "$app"
bun "$DUNST/scripts/kit.ts" typescript "$app"
```

`kit.ts` copies missing files from `templates/<language>/` (including dotfiles), root `nx.json`, `tools/verify-workspace.ts` and the four portable scripts. It doesn’t upgrade kits. It can add missing keys to compatible `package.json` and `tsconfig.json` only if no other kit destinations exist except `.gitignore` and generated registries.

For TypeScript projects using Effect, declare `effect` in the root `package.json` before copying if it belongs there. Otherwise merge the [Effect project instructions](adoption/effect.md#project-instructions) when adapting the kit.

Review every `kept` line. Reconcile conflicts, differing arrays and commented JSON manually. Merge `node_modules/` and `.nx/` into any kept `.gitignore`. Regenerate existing registries with the reported command; never edit them.

**Without Bun (Python or Rust):** copy the template contents to the project root, `nx.json` and `tools/verify-workspace.ts` to the same relative paths, and `file-size.sh`, `width.sh`, `expiry.sh` and `markdown.sh` from `scripts/` to `tools/`. Preserve existing files and merge manually.

### 2. Adapt the kit

Find placeholders for project names, features and owners:

```sh
git -C "$app" grep --untracked -l -E '<fill-[a-z-]+>'
```

Replace them using the [sample app and `sample-fills.json`](templates/fixtures/) as examples. Follow your language guide below for the first feature, registry generation and checks. [Baseline existing violations](adoption/gates.md#the-baseline) and lower the baseline as you fix them.

### 3. Run the project’s checks

Use Node 26 alongside the native toolchain. Run from the Git root; installation may need network access. Both commands [verify workspace coverage](adoption/nx.md) before Nx runs the native tools.

| Guide                                | Install                                         | Checks without tests | Full check      |
| ------------------------------------ | ----------------------------------------------- | -------------------- | --------------- |
| [TypeScript](adoption/typescript.md) | `bun install`                                   | `bun run gates`      | `bun run check` |
| [Python](adoption/python.md)         | `uv sync` and `npm install --ignore-scripts`    | `make gates`         | `make check`    |
| [Rust](adoption/rust.md)             | `just tools` and `npm install --ignore-scripts` | `just gates`         | `just check`    |

Review and commit the files, lockfiles and Dunst pin. Checks use the project’s `tools/`; you can remove the checkout or snapshot.

## Install or verify a snapshot

Requires `sh`, Git and Python 3. Set `DUNST_SHA` to a reviewed commit (40 lowercase hex characters) and `DUNST_SOURCE` to a trusted local checkout containing it. Keep the cache private, trusted and outside the application.

```sh
set -eu
cache=${XDG_CACHE_HOME:-$HOME/.cache}/dunst
snapshot=$(sh "$DUNST_SOURCE/scripts/install.sh" "$DUNST_SHA" "$cache")
DUNST=$snapshot
```

Stdout is the absolute `<cache>/<sha>` path plus newline. Relative caches resolve from the caller’s directory. No `current` pointer.

Every install, including cache hits, verifies regular files’ paths, modes and blob hashes against raw Git objects. Other file types are rejected. Checkout edits, replacement refs, filters and archives don’t apply. One rename publishes the adjacent staging tree; concurrent installs can reuse a verified pin.

Missing objects, invalid pins or modified snapshots cause a nonzero exit with stderr diagnostics. No fallback. Investigate and move bad snapshots aside before retrying. Never edit snapshots or install dependencies inside them. Verification can’t authenticate approval, sandbox code or exclude concurrent writers with your privileges.

## Upgrade and roll back deliberately

Review the diff. Install alongside the old snapshot and commit the new pin. Revert that commit to roll back the pin.

Port application changes **in a separate commit**. Start with a clean worktree and a reviewed `NEXT_SHA` changing `scripts/markdown.sh`:

```sh
next=$(sh "$DUNST_SOURCE/scripts/install.sh" "$NEXT_SHA" "$cache")
git -C "$DUNST_SOURCE" --no-replace-objects diff "$DUNST_SHA" "$NEXT_SHA" -- scripts templates/typescript nx.json tools/verify-workspace.ts
patch=$(mktemp)
git -C "$DUNST_SOURCE" --no-replace-objects diff "$DUNST_SHA" "$NEXT_SHA" -- scripts/markdown.sh >"$patch"
git -C "$app" apply --check -p2 --directory=tools "$patch"
git -C "$app" apply -p2 --directory=tools "$patch"
rm "$patch"
git -C "$app" diff -- tools/markdown.sh
(cd "$app" && bun run check)
git -C "$app" commit -m "Take markdown gate from Dunst $NEXT_SHA" -- tools/markdown.sh
upgrade=$(git -C "$app" rev-parse HEAD)
```

On conflict, stop and reconcile local edits against both snapshots. Never overwrite the app with a template. To undo the port, run `git -C "$app" revert --no-edit "$upgrade"` and rerun the project check.
