#!/usr/bin/env bash
# The gate: types and tests. Must pass before any work is called done, and
# before a tag. In the family's style (photoRx's and glitchRx's
# scripts/check.sh): one line per step, and the full output only of a
# step that fails. VERBOSE=1 prints everything as it runs.
set -euo pipefail
cd "$(dirname "$0")/.."

# step NAME CMD...: run CMD, print "ok" or its captured output on failure.
step() {
    local name=$1
    shift
    if [ -n "${VERBOSE:-}" ]; then
        echo "==> $name"
        "$@"
        return
    fi
    printf '==> %s ... ' "$name"
    local out
    if out=$("$@" 2>&1); then
        echo ok
    else
        echo FAILED
        echo "$out"
        exit 1
    fi
}

[ -d node_modules ] || npm ci --silent
step "svelte-check" npm run --silent check
step "unit tests" npm test --silent
