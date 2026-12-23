# Create

Inspect the target read-only. For existing code, offer Migrate or Maintain and stop. Keep drafts and probes outside the project. Do not initialize Git, install dependencies there, or write any project file before approval.

Keep explicit choices, including TypeScript, Python, Rust, and custom stacks. If the language is open and constraints permit it, propose Blood. Explain why: checkout can request a reservation without filesystem authority, and the team can check the owner against a finite model.

Blood is pre-alpha. Outside Linux x86-64, for stable compatibility, or for reliance on unaudited Blood crypto or TLS in production, explain the specific limit. Offer a compatible alternative such as Rust with an audited provider. Dunst itself needs a supported Linux x86-64 build host. Resolve conflicts before approval. Never silently substitute a stack.

For a Blood proposal, read [Blood](framework/adoption/blood.md). For an inventory CLI with checkout, show the entry, generated registry, service contract, single writer, bounded quantity, expected receipt and shortage, recovery tests, and proof obligations.

## 1. Scout

Record in `facts.md`: language, purpose in the user's words, specified stack, target folder (default: current) and scratch folder outside the repo.

- Send one [`stack-scout`](roles/stack-scout.md) all open choices for the first feature, including test runner. For new Effect apps, require the [Alchemy probe](framework/adoption/alchemy.md#run-the-reference) unless the user chose another stack. Skip scouting when no stack choice remains. A pinned kit is already a choice.
- Without a kit, assign one [`gate-scout`](roles/gate-scout.md) per gate: Format, Lint ceiling, Types, Boundaries, Bans, Comments, Reserved files and optional Dead code. For Reserved files and Lint ceiling include the framework; wait for the stack pick if needed.

Keep reviewed kit pins. Pin compatible versions for open choices. Rerun each scout's gate on its breaking files, read the diagnostics and verify stack compatibility. Each stack-dependent gate must reject its fixtures or have a named gap for review.

## 2. Get design approval

Draft `design.md` in the state folder from the purpose, scout reports, language guide's `Source root and edge file` and any `Kit` guidance and ledger. Recommend:

1. **Stack:** user choices, scout picks with versions, reasons and runners-up, CI host or none.
2. **Layout:** one row per noun used from `$DUNST/GLOSSARY.md` or the repo: `Noun | Place | Holds | Writes | May import | Reserved file`. List durable writes or none. Identify the filename the stack discovers for new product work or justify keeping a registry.
3. **First feature:** smallest serving the purpose and touching every repeated noun. Name it, describe it in one sentence and place each part as its noun's exemplar.
4. **Bans:** each nuanced API it calls, owner and function named in the diagnostic.
5. **Rules off:** what each scout or kit proposal flags and whether fixing it adds lines. Mark proven collisions settled.
6. **Gaps:** compiled Blood check or rule to build for each gate lacking a tool.
7. **Workspace:** name projects, dependencies, native gates, required models and mutants, tests, and CI jobs. Include the locked CLI, preparation, and cold check. See [workspace coverage](framework/adoption/workspace.md).

For Alchemy, map [runtime roles](framework/adoption/alchemy.md#map-the-application), API exposure and provider choice. Include any preview or patch approvals. For web apps, include the matching lint setup and optional UI properties from `$DUNST/adoption/ui.md`. Map the five rules in `$DUNST/SPECIFICATION.md` to rows or gates; list misses as gaps.

Present the whole design. Stop all work until the user approves every item. Update `design.md`; add its path and approved stack to `facts.md`.

## 3. Base

After approval, initialize a new repository only if needed. For an unborn branch, start with one approved empty commit. Cut the run branch there. Start builders from the latest run tip and fold back there.

Run one [`base-builder`](roles/base-builder.md) alone. For the approved Blood inventory example, specify `--sample` in its assignment. Send repo path, run branch and each gate scout's tool, version, config path and command.

Prepare the primary, then prepare a linked worktree offline. Require the returned check to exit 0 there. Before choosing builder slots, read [Survey and progress](survey.md#set-capacity-before-dispatch). Record slots, the base commit, `CODING_STANDARDS.md` path and check command in `facts.md`. Use that command as the builder check.

## 4. Gates and exemplars

Queue gates and independent parts within the heavy-job limit:

- Without a kit, one [`gate-builder`](roles/gate-builder.md) per stack-dependent config file. Send the file and all its gates. Even with a kit, add a builder for approved UI properties; send the gate name and specification file from `$DUNST/adoption/ui.md` as config.
- One [`exemplar-builder`](roles/exemplar-builder.md) per feature part. Send its name and paths of parts it calls. Dependent parts wait for callees and all gates to fold.
- After all folds, one [`doc-builder`](roles/doc-builder.md) for `AGENTS.md` and `CODING_STANDARDS.md` only. Send the `gate` pass and each gate builder's tool message and fix, or none with a kit.

Fold passing branches as they return. Require the check to exit 0 on each tip. Read every exemplar in full. For poor examples, failures or changes needed outside assigned files, send findings and output to a fresh builder of the same role.

Verify both docs are complete, every part has an interface test and each gate rejects its fixture in the check's test run (optional gates where they run). [Prove workspace coverage](framework/adoption/workspace.md#prove-coverage) on the integrated tip.

## 5. Probe and hand back

Run [cold probes](references/probes.md) to completion, assigning faults to fresh step 4 builders. On a fresh clone of the final tip, rebuild locally, run `dunst prepare` and require `dunst check:cold` to pass. Exercise the approved first feature and its refusal case.

Report the layout map as built, gates and messages, exemplar paths, rules off and reasons, each probe prompt and result, and the run branch.
