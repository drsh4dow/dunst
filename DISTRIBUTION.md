# Install and update Dunst

Choose what you want to use:

- [Agent skills](#use-the-agent-skills) bring Dunst into a conversation. Each skill works independently, without a separate checkout.
- [Language kits](#apply-a-kit) add files and checks to your project. Once copied, those files belong to your project.
- [Verified snapshots](#install-or-verify-a-snapshot) let you reproduce an install offline from a reviewed Git commit.

## Use the agent skills

For the latest version, see the install commands for [dunst](README.md#try-it-on-your-next-change) and [dunstify](README.md#adopt-dunst-across-a-project). To pin a release, set `DUNST_SHA` to a reviewed commit’s full 40-character lowercase SHA and run the command for the skill you want:

```sh
npx skills add "drsh4dow/dunst@$DUNST_SHA" --skill dunst --gitignore
npx skills add "drsh4dow/dunst@$DUNST_SHA" --skill dunstify --gitignore
```

The CLI may detect your agent automatically. To choose the agent and project scope explicitly, add `--agent <name> --project`. For a project install, commit `skills-lock.json` and the ignore entries, not the installed files. `--gitignore` keeps them out of application checks. Restore with `npx skills install --frozen-lockfile`. To upgrade or roll back, select another reviewed commit. Neither operation changes files already adopted into your application.

**[dunst](skills/dunst/SKILL.md)** can run automatically for everyday work. Try asking “Where should retry state for the new import live?” Look for one owner, a limit on retries and an operation that hides the retry logic from callers.

**[dunstify](skills/dunstify/SKILL.md)** needs Git, Bun, the target stack’s tools and package access, plus an agent that can isolate Git worktrees and start independent workers. Invoke it explicitly with a request such as “Use dunstify to create a Python CLI” or “Use dunstify to migrate this repository.” Review the design before approving changes. Installation alone never authorizes migration.

If your agent can’t restrict automatic invocation, register only `dunst` for automatic use. Open `dunstify/SKILL.md` manually when you want the workflow. Without worker or worktree support, follow the [manual adoption guide](adoption/gates.md) instead.

## Apply a kit

### Get the files

Set `DUNST` to the absolute path of a local checkout or [verified snapshot](#install-or-verify-a-snapshot). If you don’t have either, run this outside your project:

```sh
git clone https://github.com/drsh4dow/dunst.git
DUNST="$PWD/dunst"
```

### 1. Copy the kit

For an **existing project**, [record current behavior](adoption/pins.md) and [compare your checks with the kit](adoption/gates.md) before copying anything. Review scenario files before running them: they can execute shell commands and read files. Work in a clean Git worktree because the installer can leave a partial copy if interrupted.

For a **new project**, run:

```sh
app="$PWD/my-service"
git init -q "$app"
bun "$DUNST/scripts/kit.ts" typescript "$app"
```

Substitute `python` or `rust` for `typescript` as needed. For an existing project, set `app` to its Git root and skip `git init`.

`kit.ts` copies missing files. It doesn’t update an installed kit.

- On first adoption, it can add missing keys to compatible `package.json` and `tsconfig.json` files. It won’t rewrite them if any other non-generated kit destination already exists.
- Review every `kept` line. Reconcile conflicts, differing arrays and commented JSON by hand. Regenerate existing registries with the reported command instead of editing them.

**Without Bun:** copy missing files from `templates/<language>/` into the project root, including dotfiles. Copy `file-size.sh`, `width.sh`, `expiry.sh` and `markdown.sh` from `scripts/` into the project’s `tools/`. Preserve existing files and merge changes by hand. The TypeScript kit itself still needs Bun.

### 2. Adapt the kit

Find the placeholders and replace them with your project’s names, features and owners:

```sh
git -C "$app" grep --untracked -l -E '<fill-[a-z-]+>'
```

Use the sample app and `sample-fills.json` in [the matching fixture directory](templates/fixtures/) as examples. Follow the language guide below to set up your first feature, generate the registry and configure checks. For existing violations, [record a baseline](adoption/gates.md#the-baseline) and lower it as you fix them.

### 3. Run the project’s checks

Run these commands from the project root. Installing stack tools and dependencies may need network access.

| Guide                                | Install       | Checks without tests | Full check      |
| ------------------------------------ | ------------- | -------------------- | --------------- |
| [TypeScript](adoption/typescript.md) | `bun install` | `bun run gates`      | `bun run check` |
| [Python](adoption/python.md)         | `uv sync`     | `make gates`         | `make check`    |
| [Rust](adoption/rust.md)             | `just tools`  | `just gates`         | `just check`    |

Review and commit the files. Record the Dunst commit in your project’s version control. The checks run from the project’s own `tools/` even after you remove the checkout or snapshot.

## Install or verify a snapshot

Use a trusted local checkout with the reviewed commit available locally. Set `DUNST_SOURCE` to that checkout and `DUNST_SHA` to the full 40-character lowercase commit SHA. The installer needs only `sh`, Git and Python 3. Use a private, trusted cache outside your application.

```sh
set -eu
cache=${XDG_CACHE_HOME:-$HOME/.cache}/dunst
snapshot=$(sh "$DUNST_SOURCE/scripts/install.sh" "$DUNST_SHA" "$cache")
DUNST=$snapshot
```

The installer prints only the absolute path `<cache>/<sha>` and a newline. Relative cache paths resolve from the caller’s directory. There’s no `current` pointer.

Each install, including a cache hit, checks paths, modes and Git blob hashes against raw Git objects. The installer accepts regular files only and ignores checkout edits, replacement refs, filters and archives. It stages a new tree beside the destination and publishes it in one rename. Concurrent installs of the same pin can reuse the verified result.

Missing objects, malformed pins and modified snapshots fail with a nonzero status and a diagnostic on stderr. There’s no fallback. Investigate a bad snapshot and move it aside before retrying. Don’t edit snapshots or install dependencies inside them. Verification doesn’t authenticate who approved the SHA, sandbox code or protect against a concurrent writer with your privileges.

## Upgrade and roll back deliberately

Review the diff between commits. Install the new snapshot alongside the old one and commit the new pin in your project. Revert that commit to select the previous release.

Port changes to your application in a **separate commit**. For example, starting with a clean app worktree and a reviewed `NEXT_SHA` that changes `scripts/markdown.sh`:

```sh
next=$(sh "$DUNST_SOURCE/scripts/install.sh" "$NEXT_SHA" "$cache")
git -C "$DUNST_SOURCE" --no-replace-objects diff "$DUNST_SHA" "$NEXT_SHA" -- scripts templates/typescript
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

If the patch conflicts, stop and reconcile local edits using the two snapshots. Don’t overwrite the application with the newer template. To undo just the reviewed change, run `git -C "$app" revert --no-edit "$upgrade"` and rerun the project check.
