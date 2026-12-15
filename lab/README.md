# Run a cold contributor study

[Results](RESULTS.md) · [Preregistration](PROTOCOL.md) · [Decisions and hypothesis inventory](DECISIONS.md) · [Analysis](analysis/README.md) · [Roadmaps](evolution/README.md)

No kit depends on the lab. Inspect evidence from a clean checkout without an agent or subscription:

```sh
bun install --frozen-lockfile
bun run test:lab
bun lab/export.ts analyze lab/evidence/architecture.jsonl architecture
bun lab/export.ts analyze lab/evidence/policy.jsonl policy
```

Tests use trusted fixtures for before/after parity, solutions, plausible mutants, protection, interrupted payment, scope and synthetic decisions. Only [ledger rows](evidence/) are live measurements. Each `sha` identifies a private receipt. `revisions.json` records Git pins, tool versions, schedule and protocol digests. Rows support recomputing comparisons, not replaying private patches. Never publish raw receipts: they contain generated source and diagnostics.

## Live prerequisites

Study 1 used:

- x86-64 Linux, user systemd bus with delegated cgroup v2 memory/swap/tasks/CPU controls, user namespaces, `/proc`, tmpfs `/dev/shm`, `prlimit`, `bwrap` 0.13.1 with temporary overlays.
- Bun 1.4.5, Git, `/usr/bin/python3` (3.14), `python` on PATH, rustup Rust 2024 and `cc`.
- Baseline: `/usr/bin/python3.14`, uv, make, git and Node under `/usr`. Fetch/build frozen `uv.lock` dependencies from trusted sources before going offline.

Keep several GiB of disk free and allow 2 GiB RAM per active sandbox. Avoid parallel kit setup on quota-limited `/tmp`.

**Use a disposable dedicated account or VM.** `/usr` mounts read-only; keep it secret-free. Restrict harness, task, adapter, dependency cache and receipt edits to trusted people. Setup and adapters run on the host: never use untrusted checkouts. Candidates get no host shell. The shell pilot is not a sandbox.

```sh
bun lab/sandbox/doctor.ts
DUNST_LIVE_BOX=1 bun run test:lab
```

The doctor tests namespaces, read-only state, sibling and network isolation, session separation and runtimes, not kernel security.

### Transport

The broker starts a fresh trusted process in an empty directory, appending `provider/model` and thinking level to argv. UTF-8 stdin carries the product prompt, optional map, protocol, full editable source and any previous diagnostic. Stdout must be one JSON object:

```json
{
	"model": "provider/model",
	"text": "{\"src/main.rs\":\"fn main() {}\\n\"}",
	"input": 800,
	"cached": null,
	"output": 23,
	"cost": null
}
```

- `input` includes cache reads and writes; `cached` counts read tokens. `cost` is nominal USD. Unknowns are null, not zero.
- `text`: one file map under `src` (null deletes) or the requested refusal line. No executable commands, hidden probes or candidate tests. Only kit trials offer iterative `make check` and `@generate`.
- A fresh reply can repair malformed maps using current files and feedback, not conversation history. Never retry transport failures.

The [Study 1 adapter](contributor/pi.ts) uses Pi 1.10.0 without tools, MCP, skills, context, sessions or discovery. It approves only its empty temporary project for one-request settings. It relies on providers honoring request hooks and retry settings. A Linux supervisor reaps descendants.

Use authorized subscriptions. `MODEL_PROVIDER_EXTENSION` below registers the second family. Trust only reviewed extensions. Keep keys out of arguments, prompts, results and commits. To switch transports, update the adapter command, identity/version capture and models in [protocol.ts](protocol.ts), review the boundary and freeze a new revision.

## Execute and resume

**82 attempts, consuming quota or money.** Check active accounts and costs first. Use private output outside the checkout.

**Reproduction only:** the validation module below is public. For new decisions, quarantine a new independently authored module outside the development tree. Freeze its digest before the first request. Never import it during tuning.

```sh
set -eu
umask 077
out=$(mktemp -d "$HOME/study-XXXXXXXX")
export MODEL_PROVIDER_EXTENSION="$HOME/.pi/agent/extensions/claude-accounts/index.ts"
bun lab/baseline.ts "$out/baseline"
bun lab/run.ts architecture "$out/architecture"
bun lab/run.ts policy "$out/policy"
bun lab/run.ts policy "$out/policy" "$PWD/lab/corpus/withheld/index.ts"
bun lab/run.ts evolution "$out/evolution"
bun lab/run.ts replication "$out/replication"
bun lab/export.ts rows "$out/policy" "$PWD/lab/corpus/withheld/index.ts"
bun lab/export.ts roadmaps "$out/evolution"
```

- **Resume:** `baseline.ts` requires a new directory. For `run.ts`, repeat the exact command and output path. `protocol.json` freezes revision, schedule, host and model configuration. Each assignment claims a path before dispatch and atomically publishes `result.json`, linked to its predecessor by SHA-256. Verified receipts replay without model calls.
- **Interrupted mid-attempt:** confirm the original process stopped. Charges may already apply. On the current runner, set `ABANDON_ATTEMPT=<exact-id>` for one resume. This records an incomplete, non-promotable attempt without another request; time, usage and changes are null.
- **Stop conditions:** changed manifest, missing middle receipt, invalid hash or unavailable sandbox. No unsandboxed fallback. The chain detects accidental drift, not malicious rewriting. Preserve and investigate conflicting or corrupt records. Never delete completed slots or discard pairs after provider or grading failures.
- **Validation:** `development.json` marks the embargo boundary. Validation replays earlier receipts and verifies the held-out digest before import.
- **Outputs:** completed `run.ts` studies write `rows.json` and `analysis.json`. Only policy writes `selection.json`. Acceptance selects the reversible context overlay in the receipt, never the working tree. Rejection or inconclusive results retain control and preserve the candidate as evidence. Applying policy requires separate review.

### Reproducibility limits

Inspect historical inputs with `git worktree add --detach <new-path> <revision>` using `evidence/revisions.json`. At `83941cf`, supply the absent validation file by absolute path from this checkout. `2cef150` adds the follow-up.

**Use the current runner for live work.** It adds timeout and retry safeguards absent from the study. Hosted responses may vary. Row IDs are unique only within study and protocol digest.

## Add one experiment

1. Choose one [failure](DECISIONS.md). Preregister mechanism, estimand, contrast, budgets, order, task/family counts, achievable effect, costs, exclusions, safety veto and analysis. Use new held-out tasks. Never silently edit a frozen protocol.
2. Register tasks and arms in `protocol.ts`. Give each [Python](corpus/python/index.ts), [TypeScript](corpus/typescript/index.ts) or [Rust](corpus/rust/index.ts) task a product prompt, difficulty, independent CLI probes and frozen regressions. Supply fresh relative files and arguments. Compare exit, stdout, stderr and **all** final data files. Use `python3 -m app`, Bun or Rust `--edition=2024 -D warnings`. Reserve structural predicates for requirements behavior can’t express. Before paying, verify parity between starts and test a plausible wrong solution.
3. Bind one reversible change in `trial.ts`. Keep common checks identical. Give source-only arms the same file-map tool. Dunst-only source checks approximate ownership, edge access and canonical registry shape, not every invariant. Carry only accepted source and previous probes except explicitly retired behavior. Never treat divergent histories as independent pairs.
4. Commit, run the doctor, freeze with `run.ts` and inspect assigned outcomes and costs before interpreting the [decision](analysis/README.md). Publish sanitized rows with protocol digest and limitations. Require separate blinded independent review for subjective assessments, not proxy scores.
