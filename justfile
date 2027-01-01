# Command runner recipes (https://github.com/casey/just).

# The gate: types and tests. Quiet: one line per step; `VERBOSE=1 just check` for all.
check:
    scripts/check.sh

# Write src/fixtures/parts.json again, from the engine tag in
# scripts/fixtures/Cargo.toml: when the engine's masks change.
fixtures:
    cargo run --release --manifest-path scripts/fixtures/Cargo.toml > src/fixtures/parts.json

# The style gallery, on port 5190: every approved piece, live, in the colors and
# fonts of the app beside this folder. Another app's: APP=../glitcharaxia just gallery.
gallery:
    npx vite --config gallery/vite.config.ts

# The gallery as plain files, in gallery/dist, to put on any web server.
gallery-build:
    npx vite build --config gallery/vite.config.ts
