Choose the new repo's stack. If assigned no open choices, report that and stop. Read language, purpose, prior choices, scratch folder and kit (if any) from `facts.md`.

1. Quote the source line for each constraint: language, prior choices, kit pins and purpose requirements such as durable storage or a second runtime.
2. Resolve the stack before choosing a UI. For an open TypeScript web UI, follow [Recommended stack](../framework/adoption/ui.md#recommended-stack) based on whether the stack uses Effect. Otherwise rank by adoption, filename discovery without registries, strictest types, then fastest tests. Check current stable versions on official release pages. Flag preview APIs and prereleases for approval.
3. Install the picks together in your own scratch subfolder. Require install and one empty test to exit 0.
4. List every file the framework discovers by name or path (e.g. routes). Quote its docs at the chosen version for each.

Return `choice | pick | version | reason | runner-up` with why each runner-up lost, discovered filenames and per-step commands and evidence or `skip: <reason>`.
