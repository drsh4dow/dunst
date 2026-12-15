# Philosophy

Make the right change the easiest one to copy.

Imagine a contributor who sees a task and two nearby files. They copy the closest example, edit the file already open and stop when the checks pass. What mistake can they make without noticing?

Suppose a second importer needs to retry failed requests. The first importer has a loop that retries forever. Adding a warning to the design guide leaves that loop as the easiest example to copy. Instead, give both importers one operation that limits attempts and reports what happened when it gives up. Test that failure and remove the old loop.

## Ordered commitments

When goals conflict, the higher one wins.

1. **Correctness and safety.** Validate inputs at the boundary. State what must hold before and after a write. Give each stored value one owner. Bound work and define how callers recover when they reach a limit.
2. **Simplicity.** Revise the first working design. Remove unnecessary states, dependencies and forwarding layers. Keep a module if deleting it would spread its complexity among callers.
3. **Changeability.** Keep code that changes together in one place. Hide ordering, storage and error handling behind a small interface. Test what callers observe so private changes stay private.
4. **Agent efficiency.** Keep files, directory listings and examples small enough to read. Make the right change require fewer decisions than a shortcut.
5. **Fast feedback.** Run core checks from one command, cheapest first. Move expensive supplemental checks to CI rather than weakening them.

## How to enforce a decision

First remove the bad choice. If only the owner needs it, restrict access with visibility rules, types or static checks before relying on runtime checks. A rejection should name the owner, replacement operation or command that fixes it. Save prose and review for judgments a check can’t make.

## What carries across languages

Keep the reason for a rule separate from the tool or threshold that enforces it. For example:

- **Principle:** keep change local.
- **Portable invariant:** callers use a module’s public interface, even for types.
- **Testable policy:** cap files at 5,000 tokens so a reader can inspect a concept in one sitting.
- **Implementation:** use the language’s visibility rules and dependency checks.
- **Adoption:** capture current behavior and reduce existing violations to zero without allowing new ones.

A port preserves the [specification](SPECIFICATION.md)’s invariants, starts with its default policies and chooses native tools.

Passing more checks doesn’t necessarily mean getting more product behavior right. Measure both. Treat thresholds, comment bans, lint settings and diagnostic wording as hypotheses. [Compare alternatives](EXPERIMENTS.md) without silently relaxing the rule under test.
