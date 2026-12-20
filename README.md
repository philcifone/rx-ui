# rx-ui

The web pieces shared by [photoRx](https://github.com/philcifone/photorx)
and [glitchRx](https://github.com/philcifone/glitchrx), filled a piece at
a time as both apps need one. GPL-3.0-or-later.

## Pieces

| Import | What |
|---|---|
| `rx-ui/tiles` | Map tiles for a zoomed picture: which sharp pieces to ask for next, nearest the view first, in the background. |

## How the apps use it

It ships TypeScript source, not a build: each app's Vite compiles it as it
compiles its own code. Plain TypeScript where it can be; each app wires a
piece into its own store and components.

At a release, an app pins a tag, as it pins the shared Rust crates:

```json
"rx-ui": "github:philcifone/rx-ui#v0.1.0"
```

(`npm install -D github:philcifone/rx-ui#v0.1.0` writes it.) The lockfile
records the commit as `git+ssh`; for this public repo npm falls back to
HTTPS, so CI and package builds need no keys.

While a change to `rx-ui` is being made alongside an app, the app's
branch names the working copy instead, and npm links it:

```json
"rx-ui": "file:../../rx-ui"
```

That branch merges only once `rx-ui` is tagged and the tag pinned.

## Developing

```bash
npm ci
just check    # types and tests
```

Release: update the CHANGELOG and `package.json`'s version, `just check`,
commit `chore(release): X.Y.Z`, tag `git tag -a vX.Y.Z -m "rx-ui X.Y.Z"`.
