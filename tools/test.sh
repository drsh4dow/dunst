#!/bin/sh
locals=$(git rev-parse --local-env-vars) || exit 2
unset $locals
[ $# -gt 0 ] || set -- ./scripts ./pilot
exec bun test --parallel=2 --max-concurrency=2 --timeout=30000 "$@"
