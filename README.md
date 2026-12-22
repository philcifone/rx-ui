# rx-ui

The web pieces shared by [photoRx](https://github.com/philcifone/photorx)
and [glitchRx](https://github.com/philcifone/glitchrx), filled a piece at
a time as both apps need one. GPL-3.0-or-later.

## Pieces

| Import | What |
|---|---|
| `rx-ui/depth.css` | The family's depth: raised surfaces, wells, domed keys and tabs. Import it after the app's own `app.css`, whose colors it reads; the app's differences go in a file after it. |
| `rx-ui/tiles` | Map tiles for a zoomed picture: which sharp pieces to ask for next, nearest the view first, in the background. |

## How the apps use it

It ships TypeScript source, not a build: each app's Vite compiles it as it
compiles its own code. Plain TypeScript where it can be; each app wires a
piece into its own store and components.

At a release, an app pins a tag, as it pins the shared Rust crates:

```json
"rx-ui": "https://github.com/philcifone/rx-ui/archive/refs/tags/v0.1.0.tar.gz"
```

(`npm install -D https://github.com/philcifone/rx-ui/archive/refs/tags/v0.1.0.tar.gz`
writes it.) Pin the tarball, not `github:philcifone/rx-ui#v0.1.0`: npm 12
refuses git dependencies (`EALLOWGIT`), and npm records one as `git+ssh`,
which CI cannot fetch. The tarball holds the same source, and the
lockfile checks it by its integrity hash. npm 12 fetches a URL
dependency only when the project opts in, so the app's `.npmrc` (beside
its `package.json`) says:

```ini
allow-remote=root
```

`root` allows it for the app's own dependencies only.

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
