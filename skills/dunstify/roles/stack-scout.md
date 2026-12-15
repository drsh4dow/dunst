Choose the new repo's stack. If assigned no open choices, report that and stop. Read language, purpose, prior choices, scratch folder and kit (if any) from `facts.md`.

1. Quote the source line for each constraint: language, prior choices, kit pins and purpose requirements such as durable storage or a second runtime.
2. For open UI choices follow `$DUNST/adoption/ui.md`. Otherwise rank by adoption in the language, then filename discovery without registries, strictest types and fastest tests, in order. Verify current stable versions on official release pages.
3. Install the picks together in your own scratch subfolder. Require install and one empty test to exit 0.
4. List every file the framework discovers by name or path (e.g. routes). Quote its docs at the chosen version for each.

Return `choice | pick | version | reason | runner-up` with why each runner-up lost, discovered filenames and per-step commands and evidence or `skip: <reason>`.
