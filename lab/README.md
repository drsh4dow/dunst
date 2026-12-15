# Run a cold contributor study

[Results](RESULTS.md) · [Preregistration](PROTOCOL.md) · [Decisions and hypothesis inventory](DECISIONS.md) · [Analysis](analysis/README.md) · [Roadmaps](evolution/README.md)

This is a research tool, not a dependency of any Dunst kit. Run commands from a clean checkout. You do **not** need an agent or a subscription to inspect the evidence:

```sh
bun install --frozen-lockfile
bun run test:lab
bun lab/export.ts analyze lab/evidence/architecture.jsonl architecture
bun lab/export.ts analyze lab/evidence/policy.jsonl policy
```

The tests use trusted fixture implementations. They check before/after parity, successful solutions, plausible mutants, protection, interrupted payment, scope, and synthetic decisions. Only the ledger rows in [evidence](evidence/) are live measurements. Each row's `sha` identifies its private receipt. `revisions.json` records full Git pins, tool versions, schedule and protocol digests. The detailed private records contain generated source and raw diagnostic text and should not be put in a public log. The committed rows support recomputing the comparisons, not independent replay of every private patch.

## Live prerequisites

Study 1 ran on x86-64 Linux with Bun 1.4.5, Git, a running user systemd bus with delegated cgroup v2 memory/swap/tasks/CPU controls, user namespaces, `/proc`, a tmpfs `/dev/shm`, `prlimit`, `bwrap` 0.13.1 with temporary overlays, `/usr/bin/python3` (3.14), `python` on PATH, rustup Rust 2024 and `cc`. The baseline additionally needs `/usr/bin/python3.14`, uv, make, git and Node in the `/usr` tool tree. The kit's `uv.lock` is frozen; fetch/build its dependencies from trusted sources before going offline. Keep several GiB free on disk, avoid parallel kit setup on quota-limited `/tmp`, and allow 2 GiB RAM per active sandbox.

```sh
bun lab/sandbox/doctor.ts
DUNST_LIVE_BOX=1 bun run test:lab
```

The doctor exercises real namespaces, read-only state, blocked sibling access, no inherited session, network isolation and runtime probes. It does not certify kernel security. The command boundary mounts `/usr` read-only; use a disposable dedicated Linux account or VM with no secrets in that tree. Only trusted people may edit harness, tasks, adapter, dependency cache or receipts. A candidate never gets a host shell. Trusted setup and adapters run on the host. Do not point them at an untrusted checkout. Never use the old shell pilot as a sandbox.

### Transport

The broker starts a fresh trusted process in an empty directory, appending `provider/model` and thinking level to its configured argv. stdin is UTF-8 product prompt, optional map, protocol, full editable source and any previous diagnostic. stdout must be one JSON object:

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

`input` includes cache reads and writes; `cached` is read tokens; `cost` is nominal USD. Unknown fields use null, not zero. `text` contains one file map (null deletes a file), or the requested refusal line. No executable command, file path outside `src`, hidden probes or candidate test channel. A fresh reply may repair a malformed map; it receives current files and feedback, not the prior conversation. Only kit trials have an iterative `make check` and `@generate` tool. No retries on transport failure.

The supplied [Pi adapter](contributor/pi.ts) uses Pi 1.10.0 with tool, MCP, skills, context, session and discovery disabled. It approves only its own empty temporary project to install one-request settings. Use authorized subscriptions. For the recorded second family the environment used `MODEL_PROVIDER_EXTENSION=$HOME/.pi/agent/extensions/claude-accounts/index.ts` (a trusted provider registration module, not a skill). Do not pass arbitrary extensions. Never put keys in args, prompts, results or commits. The adapter relies on the provider respecting the request hook and retry settings. A Linux supervisor reaps its descendants. To use another trusted transport replace the adapter command, identity/version capture and models in [protocol.ts](protocol.ts), review the boundary, and freeze a new revision. The framework itself does not load Pi.

## Execute and resume

**Paid/quota-consuming.** Check active accounts and costs first. One run of the following commands assigns 82 attempts. Use a private path outside the checkout. For the published reproduction only, the final validation module is now public to readers of this repository. For a new decision, quarantine a new independently authored module outside the development tree. Freeze its digest before the first request, never import it during tuning.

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

`baseline.ts` intentionally accepts only a new output directory. For `run.ts`, repeat the exact same command with the original output path. At the start, it freezes Git revision, schedule, host and model configuration under `protocol.json`. Each assignment claims a path before dispatch, publishes a complete `result.json` atomically and binds it to its predecessor via SHA-256. Verified receipts replay without model calls; a changed manifest, missing middle receipt or invalid hash stops the run. This guards accidental drift, not malicious rewriting. Never delete completed slots to rerun them.

If interrupted **during** an attempt, first confirm the original process is gone. There is no guarantee the provider did not already charge it. On the current runner, set `ABANDON_ATTEMPT=<exact-id>` for one resume to record that uncertain attempt as incomplete, without another request. It cannot promote; time, usage and changes are null. Preserve and investigate conflicting/corrupt evidence rather than overwriting it. Provider or grading failures are not a license to discard a pair. A missing sandbox aborts the run; no unsandboxed fallback.

`development.json` is the embargo boundary. Validation replays every earlier receipt and verifies the digest before importing the held-out task. A complete run writes all `rows.json` and `analysis.json`; only the policy study writes `selection.json`. The candidate is a reversible context overlay. Acceptance selects that variant in the receipt, not in anyone's working tree. Rejection and inconclusive results select the control and keep the candidate only as evidence. Applying a selected policy is a separate reviewed change.

### Reproducibility limits

The results reflect the frozen **historical** harness. To inspect those exact inputs use `git worktree add --detach <new-path> <revision>` with the hashes in `evidence/revisions.json`. At `83941cf` supply the validation file by absolute path from this checkout; the held-out file was not on that branch. At `2cef150` the follow-up is also available. The current runner includes post-study hardening; **use it for new live work** rather than relying on old timeout/retry behavior. No hosted backend guarantees identical responses. The committed row IDs are scoped by study and protocol digest, not global across experiments.

## Add one experiment

1. Select one failure from [the inventory](DECISIONS.md). Preregister the mechanism, estimand, contrast, budgets, order, task/family counts, achievable effect, costs, exclusions, safety veto and analysis before collecting outcomes. Use a new held-out set. Do not silently edit a frozen protocol.
2. Register the tasks and arms in `protocol.ts`. Each [Python](corpus/python/index.ts), [TypeScript](corpus/typescript/index.ts) and [Rust](corpus/rust/index.ts) task has a product prompt, difficulty, independent CLI probes and frozen regression probes. Inputs are fresh relative files and arguments; compare exit, stdout, stderr and **all** final data files. Rust builds with `--edition=2024 -D warnings`; TypeScript runs under Bun; Python uses `python3 -m app`. Add structural predicates only where behavior cannot specify the requested change. Test a plausible wrong solution and parity of both starts before paying for trials.
3. Bind a single reversible change in `trial.ts`. Source-only arms get the same file-map tool. Common checks are identical. Dunst-only checks approximate ownership, edge access and canonical registry shape using source inspection; they do not prove every specification invariant. A trajectory carries only accepted source and retains previous probes except explicitly retired behavior. Never compare divergent histories as independent pairs.
4. Commit, run the doctor, freeze with `run.ts`, inspect assigned outcomes and costs before interpreting the [decision](analysis/README.md), then publish sanitized rows with protocol digest and limitations. Treat subjective assessments separately: require blinded independent review, not a proxy score.
