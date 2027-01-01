# CLAUDE.md

Rules for agents on `rx-ui`, the web pieces shared by photoRx (`~/coding/photoraxia`),
glitchRx (`~/coding/glitcharaxia`) and scanRx (`~/coding/scanrx`).

Precedence: this file, then `~/.claude/design.md`, then `~/.claude/CLAUDE.md`.

## Where things are

| | |
|---|---|
| `README.md` | each piece, how the apps use and pin them, how to release |
| `CHANGELOG.md` | what each version changes for an app that moves its pin |
| `gallery/` | the style gallery: every approved piece, live, with when to use it (`gallery/catalog.ts`) |

## Before changing a piece

- **Look first.** Search the catalog and `src/` for a piece that does the job, and extend it
  rather than add a second. `just shared` in `~/coding/scanrx` lists the copies still in the
  apps.
- **See who uses it:** `grep -rn "rx-ui/NAME" ~/coding/{photoraxia,glitcharaxia,scanrx}/web/src`.
  A change is for all of them: keep old props working, and make new ones optional. One that
  breaks an app bumps the middle number, and the CHANGELOG says what the app must do.
- **Looks are Phil's to decide:** propose, recommend one, wait. Fixing what is plainly off
  (not centered, cut off) needs no asking.
- **Change only this repo.** What an app must change to follow, tell Phil, with the steps,
  unless the work began in that app.

## Writing one

- It knows no app: state in by props, out by callbacks, and no calls to a server.
- Colors, corners and fonts come from the app's tokens (`var(--accent)`), never as values.
- It lays itself out. Do not count on an app's class to center or space what is inside: the
  gallery shows the piece without it. Beware the names the apps style, `.plain` above all.
- Lucide icons at stroke 1.75. Light and dark, a 320 px phone to a desktop, finger, mouse and
  keyboard, and reduced motion.
- Logic goes in a plain `.ts` file with a test. Vitest runs Svelte's server build, in which
  effects never run: check those in a browser.
- A new component needs its `exports` line in `package.json`, a README row, a CHANGELOG
  entry, and a place in the catalog with a demo (or in its `LATER` list; a test fails without).
- A piece only one app has says so in the catalog. Shake is glitchRx's alone.

## The gallery

`just gallery` serves it at port 5190 on the LAN: give Phil `http://192.168.1.239:5190`, and check
whether one runs already. It wears photoRx's styles, read from the folder beside this one;
`APP=../glitcharaxia just gallery` wears glitchRx's. Look at a changed piece there in both
themes and both widths before calling it done.

To try a piece in an app, see "Moving an app's pin" in the README.

## Gate and git

- `just check` before calling work done: types, tests, and the catalog. Report the real result.
- Public repo, GPL-3.0-or-later: nothing private in it. **Never push or tag** unless Phil asks.
- A branch for each piece of work. Commit small, once green, without asking. Conventional
  Commits, no AI attribution lines. Merge only when Phil asks, as the apps do:
  `git merge --no-ff BRANCH -m "Merge branch 'BRANCH': what it did"`.
- A tag never changes, so nothing here reaches an app until its pin moves. An app's branch
  that links this folder merges only once the tag is out and pinned.
- No emojis in any file.
