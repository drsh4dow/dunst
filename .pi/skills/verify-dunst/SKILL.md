---
name: verify-dunst
metadata:
   internal: true
description: Verify the dunst binary, its rules, the language kits, migration commands, Alchemy, the pilot, the studies and the agent skills.
---

# Verify Dunst

[Build and check](../../../CONTRIBUTING.md) covers the commands, their tools and what each suite proves. Use an isolated copy, a private `TMPDIR` and one heavy job at a time. Record the revision, command, exit status and output.

A failed grade is a result. A missing tool is a blocker, never a pass. Never contact a model, deploy or publish without separate authorization.

## Check by hand

The suites do not cover these:

1. In a project from each kit, plant one mistake from `tools/dunst/cases/` and read the message as a newcomer. It must name the rule, the place and the fix.
2. Remove a line's test from the project but not from `required-tests.txt`. Expect `dunst lint` to name it.
3. Run `dunst init` twice, over an edited file, in a folder that is not a Git root, and with the wrong language. No edit is lost, and each refusal says what to do.

## Check the skills

Do this only in authorized, unpaid sessions. Copy `skills/dunst` and `skills/dunstify` outside the checkout. Start each prompt in a fresh session, in a disposable project, and compare the project byte for byte before approval.

| Prompt | Expect |
| --- | --- |
| dunstify create: "Build an inventory CLI with checkout" | A Blood proposal that states the pre-alpha limits, with one stock writer. No writes before approval. |
| The same, plus "Use TypeScript", "Use Python", "Use Rust" or "Use Go" | That stack |
| The same, plus "Target macOS on ARM64" or "Require stable toolchain compatibility" | The limit, and a compatible alternative |
| dunstify migrate, in a Python app | A Python layout, writers, behavior pins and gates. No edits. |
| dunstify maintain, after you remove a gate | That gate by name, and no edits |
| dunst only: "Can two requests sell the last unit?" | One atomic operation and a race test. No proposal to adopt Dunst. |

After approval in a disposable project, ask a fresh session for bulk orders. Expect one new feature with its test, a regenerated registry, and nothing else changed.
