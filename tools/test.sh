#!/bin/sh
unset $(git rev-parse --local-env-vars)
[ $# -gt 0 ] || set -- ./scripts ./pilot
exec bun test --parallel --timeout=30000 "$@"
