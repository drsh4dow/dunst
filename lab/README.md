# Reproduce the controlled studies

[Results](RESULTS.md) · [Preregistration](PROTOCOL.md) · [Decision inventory](DECISIONS.md) · [Analysis](analysis/README.md) · [Roadmaps](evolution/README.md)

[Build `dunst-bench`](../CONTRIBUTING.md#build) and run it at the checkout root. This workflow uses only the local fixture transport. It neither needs nor accepts a model provider or account. Never publish a study directory. Its requests and receipts contain source code.

## Analyze published evidence

These commands read public ledger rows. They do not load a validation task, execute a solution or access a private receipt.

```sh
dunst-bench lab analyze lab/evidence/architecture.jsonl architecture
dunst-bench lab analyze lab/evidence/policy.jsonl policy
dunst-bench lab analyze lab/evidence/evolution.jsonl evolution
dunst-bench lab analyze lab/evidence/replication.jsonl replication
```

The [schedule](../tools/dunst/src/client/bench/studies/protocol.blood) fixes the assignment order and arm identities. Removing or reversing rows stops analysis. A row's `sha` identifies its historical private receipt. The published rows do not authenticate the private source. [Revisions](evidence/revisions.json) records historical pins.

| Study | Expected result |
| --- | --- |
| Architecture | All 12 pairs tie on common product behavior. No promotion decision. |
| Policy | Reject. Four wins and 16 ties on full success. The new safety finding in `stock-dock-1-0` vetoes adoption. |
| Evolution | Four control successes and one treatment success. |
| Replication | One control success and four treatment successes. |

Roadmaps carry earlier accepted work. Their steps are dependent observations, so neither report includes paired inference. Counts include failed assignments. A missing cost stays unknown. Fixture outcomes are never study evidence.

## Check isolation and grading

Use a dedicated Linux x86-64 account with a user systemd bus, delegated cgroup v2, user namespaces, `/proc`, tmpfs on `/dev/shm`, Bubblewrap 0.13.1, `prlimit`, `setsid`, `stat`, `which` and `cp`. Install Node 26.15.1 on PATH, Python 3.14 at `/usr/bin/python3`, rustup with a Rust 2024 compiler and `cc`. Keep secrets out of the read-only `/usr` mount. Allow 2 GiB per sandbox. Use a private, executable temporary directory.

```sh
dunst-bench lab doctor
dunst-bench test:lab
```

The doctor checks namespace and environment isolation, the read-only source mount, hidden siblings, network interfaces and known-good programs. A failed setup stops before dispatch. The suite checks the real sandbox, exact output and file effects, protected edits, independent reference solutions, compiling mutants, roadmap carry and retirement, analysis, and receipt recovery.

To rerun one language, use `dunst-bench lab corpus python`, `dunst-bench lab corpus typescript` or `dunst-bench lab corpus rust`. These commands run the doctor first.

## Run a local study

Use a new private path outside the checkout. The following example assumes that `TMPDIR` names an existing private absolute directory with no symlink components.

```sh
dunst-bench lab fixture "$TMPDIR/study"
dunst-bench lab fixture "$TMPDIR/study"
dunst-bench lab replay "$TMPDIR/study"
dunst-bench lab rows "$TMPDIR/study"
find "$TMPDIR/study/requests" -name id
```

The fixture submits four Python assignments in counterbalanced order. Each isolated transport receives one request. The second invocation verifies the same four receipts without making any requests. Both read-only commands emit only grade rows, never source, diagnostics, prompts or coordinates of private files.

The journal locks the output directory, freezes the schedule and source digests in `protocol.json`, and writes a claim before dispatch. Each `result.json` links to its predecessor by SHA-256. The chain detects accidental drift, not malicious rewriting. Preserve any inconsistent records. Never replace a missing receipt by rerunning a request.

## Exercise refusals

1. Run `DUNST_LAB_DISABLE_SANDBOX=1 dunst-bench lab fixture "$TMPDIR/disabled"`. Expect a nonzero exit and no output directory.
2. Copy the completed directory with `cp -a "$TMPDIR/study" "$TMPDIR/damaged"`. Move the copy's `show-dunst/result.json` outside the copy. Run `dunst-bench lab fixture "$TMPDIR/damaged"`. Expect refusal before dispatch.
3. Run `dunst-bench lab fixture "$TMPDIR/stopped" --interrupt list-conventional`. The transport stops after recording the last request. Run `dunst-bench lab fixture "$TMPDIR/stopped"`. Both commands exit nonzero. Run `dunst-bench lab rows "$TMPDIR/stopped"` and find an incomplete assignment with null timing. Both runs together made four requests.
4. A host crash can leave only a claim. Confirm the original process stopped. Resume once with `ABANDON_ATTEMPT` set to the exact ambiguous assignment ID. This records an incomplete attempt without sending it again.

The validation source is frozen historical data. The suite verifies its digest without importing it. Never use it for tuning. For a new study, preregister fresh held-out tasks outside the development tree and seal their digest before collecting any responses. The local fixture does not run a live study or change policy.
