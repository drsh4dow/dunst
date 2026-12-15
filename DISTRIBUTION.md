# Pin a Dunst release

A release is a reviewed Git commit, not a moving branch or a package registry entry. Keep its full 40-character lowercase SHA in the **consumer's** version control. Dunst's tracked files are authoritative. A cached snapshot is disposable; files adopted into an application belong to that application.

## Install or verify a snapshot

Use a trusted local Dunst checkout containing the installer, with the chosen commit available locally. The installer needs `sh`, Git and Python 3 (standard library only). It does not need Bun, Pi, package installation or a network connection. Set `DUNST_SOURCE` to the checkout and `DUNST_SHA` to the reviewed pin. From any working directory:

```sh
set -eu
cache=${XDG_CACHE_HOME:-$HOME/.cache}/dunst
snapshot=$(sh "$DUNST_SOURCE/scripts/install.sh" "$DUNST_SHA" "$cache")
```

Success prints only the absolute path `<cache>/<sha>` and a newline. A relative cache is relative to the caller. There is no `current` pointer. Every invocation checks against Git, including cache hits. The installer reads raw objects (not checkout edits, replacement refs, filters or an archive), accepts regular files only and verifies paths, modes and Git blob hashes. It stages a new tree beside its destination and publishes it in one rename. Concurrent installs of the same pin can reuse the verified winner.

Use a private, trusted cache outside your application. Do not install dependencies or edit files inside a snapshot. Missing local objects needed for installation, malformed pins and modified snapshots fail with a nonzero status and diagnostics on stderr; there is no fallback to another version. Investigate a bad snapshot and move it aside before retrying. Verification detects changes at install time; it does not authenticate who approved the SHA, sandbox the code or protect against a concurrent writer with your privileges.

## Use the agent skills

Install from [skills.sh](https://skills.sh) using the commands in the [README](README.md#agent-skills). For a specific version, use a full Git commit in the source:

```sh
npx skills add "drsh4dow/dunst@$DUNST_SHA" --skill dunst --gitignore
npx skills add "drsh4dow/dunst@$DUNST_SHA" --skill dunstify --gitignore
```

Choose the agent and scope at the prompt. For a project install, commit the lock and ignore entries, not the skill files. `--gitignore` keeps installed assets out of application gates and source scans. Neither skill requires a Dunst checkout at runtime. Each reads only its own bundle for framework material. A project install can be pinned with the CLI's `skills-lock.json`; use `npx skills install --frozen-lockfile` for a clean restore. To switch or roll back, select the other reviewed revision. Updating skills never updates adopted application files.

The agent can select [dunst](skills/dunst/SKILL.md) for a design question or code change. For example, ask “Where should retry state for the new import live?” Even in an ordinary application, expect one clear owner, a bound on retries and an operation that hides the retry protocol from callers, without a repository migration.

Choose [dunstify](skills/dunstify/SKILL.md) yourself. In Pi, use `/skill:dunstify Create a new Python CLI for …` or `/skill:dunstify Migrate this repository to Dunst`. The workflow needs a host that can isolate worktrees and run fresh contributors for independent probes. Review its design choices before approving changes. On hosts without invocation controls, register only `dunst` for automatic use and open `dunstify/SKILL.md` manually for adoption.

Dunstify includes the three kits, examples, gates, measurement tools and behavior pins. It needs Git, Bun, the target stack's tools and the usual package access for that stack. Installing the skill is not permission to run a migration.

For maintainers: edit the canonical documents, adoption notes, scripts and templates at the repository root. The `framework/` directories inside skills are generated distribution files, not independent implementations. Run `bun run build:skills` after an upstream change and commit the output. The repository checks reject missing, modified and stale files.

## Adopt without Pi

For a fresh repository, with Bun installed:

```sh
app=$PWD/my-service
git init -q "$app"
bun "$snapshot/scripts/kit.ts" typescript "$app"
```

Use `python` or `rust` for the other kits. Follow [the kit instructions](README.md#use-a-kit-outside-pi) to fill placeholders, install stack dependencies and run checks. Those stack tools may need network access. Review and commit the resulting files, recording the pin in the adoption commit. The app's gates run from its own `tools/`, even after deleting the cache and checkout.

`kit.ts` bootstraps an app; it is **not** an updater. It copies missing files. On initial adoption it can add missing keys to compatible plain JSON `package.json` and `tsconfig.json` files. If any other non-generated kit destination already exists, it won't rewrite those configs. Conflicts (including different arrays) and commented JSON are left for manual integration. Review every `kept` line. Use a clean worktree: copying an entire kit is not transactional.

## Upgrade and roll back deliberately

To change the framework used by a consumer, review the diff between pins, install the new SHA alongside the old one and commit the new pin in the consumer. Revert that pin change to select the old release again. Neither operation changes adopted app files.

For an app, port only the changes you want in a separate, reversible app commit. For example, with a clean app worktree and a reviewed `NEXT_SHA` that changes `scripts/markdown.sh`:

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

If a patch conflicts with local edits, stop and reconcile it by hand using the two snapshots. Don't overwrite the app with the newer template. To undo just the reviewed change, run `git -C "$app" revert --no-edit "$upgrade"` and rerun the app's check. Avoid resetting the worktree or replacing user configuration.

Run `bun test ./scripts/install.test.ts ./scripts/kit.test.ts` to exercise two local Git releases with different gate output and config defaults, app adoption and rollback, concurrent installs, missing objects and cache tampering.
