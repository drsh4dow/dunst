# Verify controlled studies locally

Use the [study protocol](../../../../lab/README.md) and local fixture transport only. Keep receipts, request counters, and held-out data private. Require a Linux user systemd bus, cgroups, bubblewrap, prlimit, and tmpfs on `/dev/shm`. Provision the pinned target tools.

1. Run `dunst lab doctor` and `dunst test:lab`. Verify the doctor exercises the real isolation provider. Disable the provider in the negative fixture. Require refusal before dispatch, without fallback.
2. Run `dunst lab fixture <out>` twice with the same private output directory. Compare `requests/` before and after resume. Expect four requests total. Run `dunst lab replay <out>` and `dunst lab rows <out>` to inspect verified results. Remove a middle receipt in a copy and expect refusal.
3. Run `dunst lab fixture <new-out> --interrupt list-conventional`. Expect refusal after the request. Resume with `dunst lab fixture <new-out>`. The interrupted attempt must remain recorded. Require no second request.
4. Recompute the published comparisons:

```text
dunst lab analyze lab/evidence/architecture.jsonl architecture
dunst lab analyze lab/evidence/policy.jsonl policy
dunst lab analyze lab/evidence/evolution.jsonl evolution
dunst lab analyze lab/evidence/replication.jsonl replication
```

Compare aggregates and decisions with the [published results](../../../../lab/RESULTS.md) and [decision record](../../../../lab/DECISIONS.md). Check exports for private receipts and held-out inputs. Report any omission or disclosure without copying sensitive data.
