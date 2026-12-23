# Build and run the native workspace

## Bootstrap without Dunst

1. Use a private writable copy of the reviewed checkout, installed project's source, verified snapshot, or skill's `framework/`. Keep the original read-only. Check the Git pin, source digest, CLI interface version, and bundle `VERSION` independently. A matching version string alone does not verify source.
2. Provision [Blood v0.0.19 for Linux x86-64](https://github.com/anomalyco/blood/releases/tag/v0.0.19) independently. Put its native compiler, matching standard store, Clang, and `ld.lld` on the build host. Reference pins: Clang 23.1.5, LLD 23.1.7, glibc 2.44, GCC runtime 16.2.1, Linux API headers 7.3. Check `blood --version` for `0.0.19`, revision `5e13f0cd`, store `c0ae8ad1`. Do not use an interpreter wrapper.
3. Work in `tools/dunst/`. Require `workspace.blood`, the root `package.blood` with entry `app.main`, member manifests, `package.lock`, and the generated `src/app/registry.blood`. Check the first-party `verify` test dependency at 0.1.0, tag `v0.0.19`. Set `BLOOD_NO_VERDICT_CACHE=1` in the process environment for proofs and cold runs. Run each command separately and stop on failure.

```text
blood pkg fetch
blood check
blood lint --frozen
blood test --frozen
blood build --release --frozen -o dunst
./dunst --version
```

4. Before trusting dispatch, require the direct tests to prove both scheduler safety and implementation agreement. Expect `dunst 1.0.0`. Stop on missing locks, changed pins, stale stores, or a version mismatch. Never resolve a new lock to rescue a build.
5. For offline use, provision the same distribution and copy the entire populated `XDG_CACHE_HOME/blood/pkgs` tree, including hidden files and Git objects, and matching standard store to the isolated host. Use a fresh private output directory and a writable private copy of the cache. Replace only the first command with `blood pkg fetch --offline`. Require identical pins and version. If fetch reports missing objects, provision the full CLI lock online in a separate trusted environment. A cache populated only for `verify` is insufficient.
6. Put this binary's directory on `PATH` and set `DUNST_BIN` to its absolute path. Switch both when testing another copy. Never trust an unrelated global installation.

## Provision the repository suites

The compiler bootstrap does not install the target tools. Before running repository checks, provision the kit dependencies and the following private inputs outside the checkout:

- For `dunst test:analysis`, `dunst test:scripts`, and the repository check, put tree-sitter 0.26.9 and Node 26.15.1 on `PATH`. Copy `templates/typescript/` to a private directory named `analysis-tools`. In the copy, use npm 11.21.3 to run `npm ci --ignore-scripts --no-audit --no-fund`. Keep `tools/oxlint/` and the locked plugin dependencies together. The kit pins Oxlint 1.96.0 and oxlint-tsgolint 7.0.2009. Add the prebuilt Linux x86-64 grammars to its `node_modules/`: tree-sitter-typescript 0.23.2, tree-sitter-javascript 0.25.0, and tree-sitter-python 0.25.0. Set `DUNST_ANALYSIS_TOOLS` to the absolute path of `analysis-tools`, not its `node_modules` subdirectory. Verify with `dunst test:analysis`.
- For `test:alchemy` on an offline runner, run `dunst prepare` in `examples/alchemy` on a connected host with the [pinned tools](alchemy.md#run-the-reference). Copy its `.dunst/store` and `.dunst/cache/pnpm` into the same layout under a private directory. Set `DUNST_ALCHEMY_SEED` to that directory's absolute path. After `dunst prepare --offline` at the repository root, `test:alchemy` copies missing inputs into the example and runs pnpm with `--offline --frozen-store`. Linked worktrees can use the prepared primary checkout instead. Run `dunst prepare` at the root to restore connected installs.
- For Python, the pilot, and offline kit checks, set `UV_CACHE_DIR` to an absolute private writable copy of a populated uv cache. Seed it with `dunst prepare` in a connected copy of the Python sample with the pinned interpreter. Verify `dunst prepare --offline` in another copy. The runner changes `XDG_CACHE_HOME`, so the default uv cache location is not sufficient.

## Map the work

Map each independently checked project to its root, direct dependencies, target pins, and native discovery commands. Account for shared inputs, fixtures, standalone examples, generated inputs, and separate CI suites. Keep an independently reviewed list of expected files, tests, and task IDs. List each phase, prerequisites, executable and arguments, inputs, time and output limits, concurrency, and no-reuse policy.

Only compiled Blood owns Dunst checks, discovery, scheduling, and grading. Keep applications and tests in their own languages. Call pinned upstream tools directly for their declared target work. Keep policy out of lifecycle hooks, executable configs, shell commands, and inline programs.

## Run from the Git root

1. Run `dunst prepare` once with the pinned tools and approved package access. Keep lockfiles. In a linked worktree, use `dunst prepare --offline`. Share only immutable downloads. Give each worker private writable stores, installations, outputs, temporary files, and test databases.
2. Run `dunst verify-workspace`. Blood discovery runs `blood check` to establish the accepted source head before `blood test --list --json --frozen`. Compare the plan with Git-visible files, including untracked files, and native suite listings.
3. Use `dunst dev` for changes and affected dependents. Missing bases, empty selections, configuration changes, and unknown paths require full checks.
4. Run `dunst gates` for static checks without tests. Run `dunst check` for gates, required proofs, then behavior tests. Use `dunst check:cold` for independent fresh verification. Production commands never reuse task results.

## Prove coverage

Find one tab-separated receipt per selected task in `.dunst/receipts/<run-id>/`. Its first nine fields match the corresponding `dunst.tsv` row. Its last field records the current outcome. Compare task receipts with the approved list and actual native listings. Require the task ID, phase, dependencies, inputs, bounded invocation, and outcome for every selected unit. Account for separate jobs. A passing summary alone cannot prove coverage.

In separate disposable copies, omit a fixture, suite, prerequisite, or cache policy. Try a cycle, unregistered project, narrowed discovery, empty test selection, or no-op command. Require refusal before launch. Fail one gate and check that its dependent never starts. Exceed the time or byte limit and cancel a running task separately. Require nonzero status, task identification, no surviving descendants, and no reusable success.

In the framework checkout, run `dunst test:workspace` for the width-dependent plan and the four failure plans. The fault task exits 17, writes five bytes against a four-byte limit, sleeps past 500 ms, or cancels the running check. Run `dunst test:process` for the descendant checks.

Run `dunst test:cache` only on isolated fixtures. Check cross-worktree behavior and changes to source, dependencies, generated files, environment, and toolchain. Even a matching result must not enable production reuse.
