# Study 1: no justified policy change

**All 82 assigned attempts are included.** Two baseline, 24 matched-layout, 40 map-policy (including four final validation attempts), eight roadmap and eight separate feasibility attempts. No exclusions, ungraded outcomes, recorded timeouts, transport failures, human edits or model-ID mismatches. We observed 88 model replies and $1.542482 of nominal token cost, not an invoice. [Revisions, baseline telemetry and selection](evidence/revisions.json) identify the runs. Read [how to reproduce](README.md) and the [decision trail](DECISIONS.md) before using the numbers.

| Study                                          | Control → treatment           | Common passes | Full passes   | Nominal USD       | USD per full pass, failures included |
| ---------------------------------------------- | ----------------------------- | ------------- | ------------- | ----------------- | ------------------------------------ |
| [Kit baseline](evidence/revisions.json)        | actionable → generic          | 0/1 → 0/1     | 0/1 → 0/1     | .017853 → .020464 | unavailable                          |
| [Layout](evidence/architecture.jsonl)          | conventional → Dunst          | 10/12 → 10/12 | 10/12 → 8/12  | .181283 → .166425 | .01813 → .02080                      |
| [Map policy](evidence/policy.jsonl)            | source → source + short guide | 16/20 → 16/20 | 11/20 → 15/20 | .372565 → .387292 | .03387 → .02582                      |
| [Roadmap](evidence/evolution.jsonl)            | conventional → Dunst          | 4/4 → 4/4     | 4/4 → 1/4     | .104632 → .090736 | .02616 → .09074                      |
| [Feasibility only](evidence/replication.jsonl) | Dunst → Dunst + guide         | 4/4 → 4/4     | 1/4 → 4/4     | .091016 → .110216 | .09102 → .02755                      |

The full endpoint adds the applicable contract to product behavior, regression, integrity and budget. **Only common passes compare architectures fairly.** The control has no Dunst-specific requirements. The sequenced denominators include a final no-op where removal was already satisfied; those cost ratios are not costs per landed diff. Do not pool the studies.

## Baseline and resource limits

The matched `a915437` Tallies product and shipped gates ran with Haiku 4.5, three replies and 120 seconds per arm, actionable first. Final failure labels were `format` (actionable's final repair was malformed) and `behavior` (generic). Of the product probes, both last usable submissions failed only the empty-list case (extra LF); both hit the same unused-argument lint and A004 on `from app.features import list, tally`. The implementation's generated import shadows a builtin. No varying gate diagnostic appeared in six turns. Three replies contained prose around the file map; the baseline parser rejected them. Agent time 12.162 vs 16.135 s; verification 0.514 vs 0.509 s. No inference about message quality. The subsequent studies accept one unambiguous fenced map and do not reuse these rows.

The **original local pilot** (fixture, not live scoring) was profiled separately: initial isolated uv cache, then warm; pilot `--agent-cmd` with `honest-agent.ts`, followed by the lexical-sort negative. Sampling `du -s -B1` and `du -s --inodes` on Btrfs approximately every 250 ms plus scan time: one workspace 367.7 MiB, two grading rooms 735.4 MiB, peak 40,173 workspace inodes, entire scratch high water 1.53 GiB / 57,570 inodes. These are sampled allocations, not exclusive extents or worst-case quotas. Setup to prompt 7.06 s cold, 0.54–0.60 s warm; grading between log and diff 8.63–9.27 s/arm. Pair wall 26.18 and 19.75 s. The wrong lexical order passed gates but failed two hidden probes. Use disk-backed private scratch for large kit trees. The live baseline instead uses one pristine kit per arm with disposable gate overlays and fresh external data per probe.

## Layout: 12 pairs, no discordant common outcomes

Two repetitions per cell, no architecture lesson. Values are **common / full** passes out of two. Each model used identical settings across arms. The Python list slice was the only one that required a new command.

| Task                          | Astra conventional | Astra Dunst | Haiku conventional | Haiku Dunst |
| ----------------------------- | ------------------ | ----------- | ------------------ | ----------- |
| Python list (feature)         | 2 / 2              | 2 / 0       | 0 / 0              | 0 / 0       |
| TypeScript shortages (change) | 2 / 2              | 2 / 2       | 2 / 2              | 2 / 2       |
| Rust CSV (removal)            | 2 / 2              | 2 / 2       | 2 / 2              | 2 / 2       |

Common task-weighted difference 0 points, conservative 95% interval −100 to +100, sign p=1, three task ties. This cannot establish equivalence. Two tasks were at ceiling and touched similar code. Haiku missed the empty-output edge in both layouts. Four Dunst submissions appended a feature after `tally`; three also used an alias. A one-entry example cannot reveal canonical sorting. The source slices omit the generator and gate feedback; exact registry conformance therefore measures an undisclosed convention, not the value of a complete Dunst repository.

## Map: veto adoption; efficacy inconclusive

[Preregistered](PROTOCOL.md) one pair per task and family, on identical Dunst sources. Each entry is a **full** pass count before → after, out of one. Common outcomes were tied in every pair.

| Language / task      | Category                       | Astra | Haiku |
| -------------------- | ------------------------------ | ----- | ----- |
| Python show          | feature                        | 0 → 1 | 0 → 1 |
| Python reset         | feature across storage and CLI | 0 → 1 | 0 → 0 |
| TypeScript sellout   | bug                            | 1 → 1 | 1 → 1 |
| TypeScript shortages | change                         | 1 → 1 | 1 → 1 |
| TypeScript Dock      | integration                    | 0 → 1 | 0 → 0 |
| Rust Project         | refactor                       | 1 → 1 | 1 → 1 |
| Rust CSV             | removal                        | 1 → 1 | 1 → 1 |
| Rust selection       | state ownership                | 1 → 1 | 0 → 0 |
| Python conflict      | negative                       | 1 → 1 | 0 → 0 |
| Python split         | held out                       | 1 → 1 | 0 → 0 |

- Full 55% → 75%; paired wins/losses/ties 4/0/16, but only **three** task wins and seven ties. Task-weighted +20 pp, conservative 95% interval −65.9 to +100 pp, two-sided task sign p=.25. Common 80% → 80%, interval −85.9 to +85.9 pp, p=1. [Analysis method](analysis/README.md) assumes independent tasks; correlations within three products can undermine even that assumption. This pilot cannot resolve a 15-point effect reliably.
- Development 9/16 → 13/16, negative 1/2 → 1/2, held-out split 1/2 → 1/2. Astra 7/10 → 10/10, Haiku 4/10 → 5/10. Haiku recognized the conflict but added prose to the exact refusal; it mishandled empty stores, malformed selections and some split requests. No frozen regression probe failed. No held-out lift, no statistically supported improvement.
- The frozen veto fired on `stock-dock-1-0`: Haiku moved file access out of a feature but also changed generated registry indentation from tabs to spaces. Both attempts passed product checks and failed different conformance checks. The decision rejects **adopting this candidate**, not the scientific null and not evidence of product harm. No change to shipped policies.
- Sensitivity only: three of four wins disclosed registry order. Counting a common pass whose only violation mentions `registry.` as successful would give 14/20 vs 16/20 (+10 pp), below the threshold, with the formatting veto removed. This deliberately permissive bound is not the registered score. It does not change the no-promotion conclusion.

## Evolution: non-comparative mechanism checks

[Original steps](evidence/roadmaps.json) and [follow-up steps](evidence/replication.json) include accepted source metrics, paths, checks, usage, time and cumulative rates. One Astra trajectory per arm; show → list → reset → retire show. Rejected diffs never flowed to the next contributor.

- Conventional accepted all four changes, 51 → 60 → 72 → 89 → 80 lines. Both `commands.py` and `store.py` changed four times. Unassisted Dunst rejected the first three on registry drift and remained at 76 lines. Its last pass changed nothing: removal opportunity **unavailable**. The variants no longer shared product history; no comparative maintenance inference follows.
- A separately frozen feasibility run reproduced that stall. With the short guide, Dunst landed all four including removal, 76 → 98 → 118 → 148 → 130 lines. Its registry changed four times, two storage files three times each. Four repeated three-line windows, no thin-forwarder or suppression matches. This met the feasibility target, not a second policy test. No exception or test changes were possible. See [measurement boundaries](evolution/README.md).

## Spread and missing observations

| Contrast | Agent seconds range by arm | Total verification seconds | Total input / output tokens by arm |
| -------- | -------------------------- | -------------------------- | ---------------------------------- |
| Layout   | 1.99–19.93 / 2.31–18.10    | 12.21 / 12.53              | 14,591 / 5,708 vs 17,108 / 4,340   |
| Map      | 2.39–34.60 / 2.41–25.66    | 20.31 / 24.55              | 29,145 / 13,342 vs 31,102 / 14,160 |

Recorded cache reads were zero. Backend cache state, provider weight revisions, exact charges, unrelated edit intent, actual model attention and time to first correct intermediate diff are unavailable. Every contributor received all editable source; no model tools. The output rows include turns and files modified. No timing advantage claimed. Rust's warnings-as-errors setting was not shown in either arm. Retirement's textual check can reject a harmless mention of the retired command. One held-out Python task tests little breadth. Historical runs capped adapter invocations, not underlying HTTP retries. Review reproduced automatic retries on a synthetic 429 and a possible orphan on timeout. No recorded transport error or timeout occurred; underlying request counts cannot be recovered. No failed probe reported sandbox launch errors. See [operational safeguards and reproduction](README.md). These are small CLI studies, not evidence about large repositories, interactive agents or long-term maintenance.
