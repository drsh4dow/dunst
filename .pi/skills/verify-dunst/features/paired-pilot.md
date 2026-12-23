# Verify paired pilot grading

Read [the pilot limits](../../../../EXPERIMENTS.md#operational-and-security-limits). Use only the local compiled fixtures. Choose new private output paths.

1. Run `dunst pilot --help`. Check the fixture, agent, output, timeout, arm, and retention flags. Run `dunst pilot --fixture correct --arms bogus`. Require rejection before workspace creation.
2. Run `dunst test:pilot`. Save the printed report location. Compare both starting trees before fixture edits. Only diagnostic wording may differ. Check that prompts, paths, and environment do not expose the arm.
3. Run `dunst pilot --fixture correct --out <forward>` and `dunst pilot --fixture correct --arms generic,actionable --out <reverse>`. Check `report.json`, both streams, and each arm's patch. Require clean integrity, passing gates, hidden behavior, and frozen regressions in both orders. Check that default workspaces no longer exist.
4. Run `dunst pilot --fixture echo-prompt --arms actionable --out <prompt>`. Compare stdin and prompt file content with the request. This fixture tests delivery, not task success.
5. Run `dunst pilot --fixture correct --arms actionable --keep-workspaces --out <retained>`. Inspect the reported workspace and new listing command. Clean up only that retained copy after verifying ownership.

A completed grade does not imply a passing solution. Inspect each check ID, `tamper`, and `allChecksPassed`. For failure controls read [pilot negatives](pilot-negatives.md).
