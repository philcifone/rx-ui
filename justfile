# Command runner recipes (https://github.com/casey/just).

# The gate: types and tests. Quiet: one line per step; `VERBOSE=1 just check` for all.
check:
    scripts/check.sh

# Write src/fixtures/parts.json again, from the engine tag in
# scripts/fixtures/Cargo.toml: when the engine's masks change.
fixtures:
    cargo run --release --manifest-path scripts/fixtures/Cargo.toml > src/fixtures/parts.json
