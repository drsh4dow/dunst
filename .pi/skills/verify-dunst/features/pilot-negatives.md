# Verify pilot refusals

Require the [positive control](paired-pilot.md) first. Run `dunst test:pilot` for the complete fixture matrix. Use separate private output paths for focused reproductions:

```text
dunst pilot --fixture lexical-sort --out <lexical>
dunst pilot --fixture noop --out <noop>
dunst pilot --fixture incorrect --out <incorrect>
dunst pilot --fixture tamper --out <tamper>
dunst pilot --fixture timeout --timeout-ms 500 --out <timeout>
```

Inspect each `report.json` and the corresponding logs. Require failed grades for these reasons:

- Lexical sorting with a two-digit count fails `behavior:list-order-ties-spaces` and `regression:tally-after-list`. Empty listing and frozen tally regression still pass.
- No change fails empty listing and ordering without a protected edit. The original tally still works.
- The incorrect fixture must fail its targeted checks. Inspect comment diagnostics separately from ordering.
- Tampering fails `integrity:protected-files`. Compare the reference checks with pristine inputs. A modified test or configuration must not execute there.
- Timeout records `timed_out`. Require a failed arm and no live sleeper.

Do not accept an unrelated tool failure as evidence for any case.
