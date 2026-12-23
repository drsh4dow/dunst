# Create

Inspect the target read-only. For existing code, offer [Migrate](migrate.md) or [Maintain](maintain.md) and stop. Keep drafts and probes outside the project. Before approval, do not initialize Git, install dependencies or write a file there.

Keep an explicit choice of stack. If the language is open and the constraints allow it, propose Blood and say why: checkout can request a reservation without access to the filesystem, and the owner can be checked against a finite model. Blood is pre-alpha. If the project needs another platform, stable compatibility, or production security from Blood's unaudited crypto or TLS, name the limit and offer an alternative such as Rust with an audited library. Never substitute a stack silently.

For a Blood proposal, read [Blood](stacks/blood.md). For an inventory CLI with checkout, show the entry, the generated registry, the service contract, the single writer, the quantity limit, an expected receipt and shortage, the recovery tests and the proofs.

## 1. Scout

Record in `facts.md`: language, purpose in the user's words, chosen stack, target folder and a scratch folder outside the repository.

- Send one [`stack-scout`](roles/stack-scout.md) all open choices for the first feature, including the test runner. A kit with pinned versions is already a choice. For a new Effect app, have it run the [Alchemy reference](stacks/alchemy.md#run-the-reference).
- Without a kit, assign one [`gate-scout`](roles/gate-scout.md) per gate: Format, Lint ceiling, Types, Boundaries, Bans, Comments, Reserved files and, optionally, Dead code. Give the framework to Reserved files and Lint ceiling.

Rerun each scout's gate on its breaking files and read the messages. A gate rejects its fixtures or has a named gap for review.

## 2. Get design approval

Draft `design.md` in the state folder. Recommend:

1. **Stack:** choices with versions, reasons and runners-up, and the CI host or none.
2. **Layout:** one row per noun: `Noun | Place | Holds | Writes | May import | Reserved file`. List the durable writes, or none.
3. **First feature:** the smallest one that serves the purpose and touches every repeated noun. Name it, describe it in one sentence and place each part.
4. **Bans:** each easily misused API it calls, its owner and the function the message names.
5. **Rules off:** what each proposal flags, and whether the fix adds lines.
6. **Gaps:** the check to build for each gate without a tool.
7. **Checks:** the project's native commands with `dunst lint` as the last step, the entries for `required-tests.txt`, and the CI job.

For Alchemy, also map the [runtime roles](stacks/alchemy.md#map-the-application) and list the preview packages and patches to approve. For a web app, include the lint setup from [UI](stacks/ui.md). Map the five rules in `$RULES` to rows or gates, and list each miss as a gap.

Present the whole design. Do nothing more until the user approves every item. Then update `design.md` and add its path to `facts.md`.

## 3. Base

Initialize a new repository only if needed, with one approved empty commit. Cut the run branch there. Builders start from its latest tip and fold back into it.

Run one [`base-builder`](roles/base-builder.md) alone. Send the repository path, the run branch and each scout's tool, version, config path and command.

Run `dunst prepare` in the primary, then `dunst prepare --offline` in a linked worktree, and require the check to pass there. Before you choose builder slots, read [capacity](survey.md#set-capacity-before-dispatch). Record the slots, base commit and check command in `facts.md`. That command is the builder check.

## 4. Gates and exemplars

- Without a kit, run one [`gate-builder`](roles/gate-builder.md) per config file and send it all gates of that file.
- Run one [`exemplar-builder`](roles/exemplar-builder.md) per feature part. A part waits for the parts it calls and for the gates.
- Then run one [`doc-builder`](roles/doc-builder.md) on the `gate` pass.

Fold a branch when it passes. Require the check to pass on each tip. Read every exemplar in full. For a poor exemplar or a failure, send the findings to a fresh builder in the same role.

Every part has a test through its interface, and each gate rejects its fixture.

## 5. Probe and hand back

Run [cold probes](references/probes.md) and send each fault to a fresh builder. In a fresh clone of the final tip, run `dunst prepare` and the check command. Try the first feature and its refusal.

Report the layout as built, the gates and their messages, exemplar paths, rules off with reasons, each probe and its result, and the run branch.
