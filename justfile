# Command runner recipes (https://github.com/casey/just).

# The gate: types and tests. Quiet: one line per step; `VERBOSE=1 just check` for all.
check:
    scripts/check.sh
