# anti-slop

Source: https://github.com/dmmulroy/anti-slop, commit `63dbb09f73438e550a6991dc6d778f979ffbf183` (2026-11-20). The kit preserves the upstream plugin sources.

The TypeScript kit loads `tools/oxlint/anti-slop/` through `ceiling.json`. Dunst adds the upstream `effect/` plugin for Effect projects.

Deviations: five `anti-slop` rules are on. They are `no-runtime-typeof`, `no-shape-in-symbol-names`, `no-unknown-parameters`, `require-readable-spacing`, and `require-safety-comment-for-type-assertion`. Four `anti-slop-effect` rules are on when `usesEffect` is true. They are `no-manual-effect-error-tag`, `no-manual-tag-comparison`, `no-manual-tagged-construction`, and `no-service-constructor-imports`. `@nkzw/oxlint-config`, which `@cloudflare/oxlint-config` extends, carries the twelve other generic rules in its `quality` plugin. It adapted them from anti-slop at `13909c9`. `no-module-mocking` and `prefer-effect-match` stay off.
