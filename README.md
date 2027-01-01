# rx-ui

The web pieces shared by [photoRx](https://github.com/philcifone/photorx)
and [glitchRx](https://github.com/philcifone/glitchrx), filled a piece at
a time as both apps need one. GPL-3.0-or-later.

## Pieces

| Import | What |
|---|---|
| `rx-ui/depth.css` | The family's depth: raised surfaces, wells, scrolling areas, domed keys and tabs. Import it after the app's own `app.css`, whose colors it reads; the app's differences go in a file after it. |
| `rx-ui/Toolbox.svelte` | A card's folded Toolbox (glitchRx's): the heading, what it holds, the in-use dot. |
| `rx-ui/EditBar.svelte` | The bar at the foot of the list being edited: select all, Group, Smush and its menu, Done, duplicate, remove. |
| `rx-ui/GroupPanel.svelte` | A group of steps: its tinted panel, header, how it blends as one, and Ungroup. |
| `rx-ui/ShakeRow.svelte`, `rx-ui/DoneKey.svelte` | The Shake row; the Done key, a green check on a gray key. |
| `rx-ui/ConfirmKeys.svelte` | A key that asks first, in place: a tap turns it into what it would do, for a few seconds. The app's own key can be the one that asks. |
| `rx-ui/Handle.svelte`, `rx-ui/pane` | The grabber on a phone's bottom pane: drag or tap it between pulled up, resting and down; and the rules for where it settles. |
| `rx-ui/MaskScreen.svelte`, `rx-ui/MaskPainter.svelte`, `rx-ui/MaskSection.svelte` | Masks: the screen a mask is worked on, the tools on the photo, and a card's section with its opacity and list of parts. All three take the app's store as `host` (`rx-ui/maskhost` says what it must have). |
| `rx-ui/MaskList.svelte` | Masks: every mask the photo has, a card over the steps that the app's mask key shows and hides. Takes the same `host`. |
| `rx-ui/mask`, `rx-ui/shapes` | A mask's types, its list's rules, and the geometry of its handles. |
| `rx-ui/maskdraw`, `rx-ui/maskview` | A mask drawn in the browser with the engine's own math, and kept part by part so a stroke redraws only what it touches. |
| `rx-ui/NoticeDock.svelte`, `rx-ui/NoticeCard.svelte` | Messages on a card at the foot of the window, above the app's bars and never on them: news that goes by itself, something to know that waits for OK, a failure, a wait with how far along it is. One dock in the app. |
| `rx-ui/AskWindow.svelte` | A question: its title, a sentence, keys at the foot. It stays, and says why, when what was asked for fails. |
| `rx-ui/Problem.svelte`, `rx-ui/Empty.svelte` | A red line with its icon, by the key or the field it is about; a whole page with nothing on it, and the key that helps. |
| `rx-ui/CategoryPage.svelte`, `rx-ui/CategoryCard.svelte`, `rx-ui/CategoryPart.svelte` | A page of settings in categories: the way to jump between them, a card for each with its icon and heading, and its parts. The cards stand alone in a shorter window. |
| `rx-ui/SwitchKey.svelte` | On or off. |
| `rx-ui/ExportSize.svelte`, `rx-ui/exportsize` | How large an export is made: whole, for a screen, for a print, or pixels, percent or a print size of your own. |
| `rx-ui/SliderRow.svelte`, `rx-ui/InfoKey.svelte`, `rx-ui/RangeInput.svelte` | A setting on one line: its name, slider and value, with its explanation behind a tiny (i). The slider alone. |
| `rx-ui/ListBar.svelte` | The list's title bar: its name, the keys that fold and edit it, and what is smushed. |
| `rx-ui/dragrows`, `rx-ui/dragorder` | Dragging the edited list's rows: to another place, onto a step to group the two, into a group and out of it; and the rules for where a row goes. |
| `rx-ui/keyboard` | Keeps the field being typed in clear of a phone's keyboard, and of iOS's own keys above it: `clearOfKeyboard()` once, as the app starts. |
| `rx-ui/SmushLine.svelte` | The smush line: dragged down past steps to press them into one picture, up to bring them back. |
| `rx-ui/CropScreen.svelte` | The crop screen: crop, quarter turns, straighten, perspective and guided lines; and the canvas, for an app that has one. |
| `rx-ui/CanvasStage.svelte`, `rx-ui/CanvasSize.svelte`, `rx-ui/CanvasTray.svelte` | The canvas's parts, as the crop screen uses them: the paper under the fingers, its size, and the list of what is on it. |
| `rx-ui/PaperLayer.svelte`, `rx-ui/paper`, `rx-ui/paperdraw` | A picture's canvas on the app's own stage, under and over the picture; its sizes and items, as the engine works them out. |
| `rx-ui/TextCard.svelte`, `rx-ui/TextStage.svelte`, `rx-ui/FontRow.svelte`, `rx-ui/Swatches.svelte` | A text's settings, wherever it is; a text on the photo, to move; the fonts; a color. |
| `rx-ui/letters` | Texts as outlines from the server, kept as they come, so the page needs no font files. |
| `rx-ui/Magnifier.svelte` | A round lens for fine work with a finger, kept in a corner; for a pipette, each pixel a square and its color round the rim. |
| `rx-ui/crop`, `rx-ui/tilt` | A crop's ratios in whole pixels; straighten and perspective as the engine does them, as a matrix for the page. |
| `rx-ui/XMark.svelte` | The cross that closes things. |
| `rx-ui/AddMaskKey.svelte` | Add mask, lit while there is one in use. |
| `rx-ui/MaskToggle.svelte`, `rx-ui/DualRange.svelte` | A mask's switch; the two-ended slider. |
| `rx-ui/closegap` | A deleted step slipping away while the others close its gap. |
| `rx-ui/slider`, `rx-ui/scroll` | Slider scales; scrolling one box, not the page. |
| `rx-ui/hold` | Press and hold (`hold`), and an icon button's name shown while held (`tip`; the app styles `.tip-bubble`). |
| `rx-ui/hoverscroll` | A sideways row that a mouse moves by resting near its end, or by its wheel. |
| `rx-ui/words` | What the app calls a step (`{ one: 'jam', many: 'jams' }`), for the components' words. |
| `rx-ui/tiles` | Map tiles for a zoomed picture: which sharp pieces to ask for next, nearest the view first, in the background. |

## The style gallery

`just gallery` serves every approved piece, live, on port 5190: its name and when to
use it, in light and dark, as wide as a phone and as a desktop. It wears the colors,
fonts and classes of the app beside this folder (`../photoraxia`; another with
`APP=../glitcharaxia just gallery`), which needs its packages installed. It is for
working here, and is in no app. `just gallery-build` makes plain files of it, in
`gallery/dist`, for any web server and any folder on it.

A new component goes in `gallery/catalog.ts` with a demo in `gallery/demos/`, or in
that file's list of those still to come: a test fails until it is in one.

## How the apps use it

The components know nothing of an app's store: state comes in as props and
goes out as callbacks. The mask tools share too much state for that, so they
take one `host` with the members `rx-ui/maskhost` lists, as the crop screen does
(`rx-ui/crophost`). They read the app's tokens (`--accent`, `--card`,
`--hairline`...) and its global classes (`.button`, `.icon`, `.plain`,
`.section-label`, `.serif`, `.dim`, `.visually-hidden`).

It ships TypeScript and Svelte source, not a build: each app's Vite compiles it as it
compiles its own code. Plain TypeScript where it can be; each app wires a
piece into its own store and components.

At a release, an app pins a tag, as it pins the shared Rust crates:

```json
"rx-ui": "https://github.com/philcifone/rx-ui/archive/refs/tags/v0.2.3.tar.gz"
```

(`npm install -D https://github.com/philcifone/rx-ui/archive/refs/tags/v0.2.3.tar.gz`
writes it.) Pin the tarball, not `github:philcifone/rx-ui#v0.1.1`: npm 12
refuses git dependencies (`EALLOWGIT`), and npm records one as `git+ssh`,
which CI cannot fetch. The tarball holds the same source, and the
lockfile checks it by its integrity hash. npm 12 fetches a URL
dependency only when the project opts in, so the app's `.npmrc` (beside
its `package.json`) says:

```ini
allow-remote=root
```

`root` allows it for the app's own dependencies only.

### Moving an app's pin

A tag never changes, so nothing here reaches an app until its pin moves.
When it does, read the CHANGELOG from the old version to the new one. Where
an entry says **Replaces**, the app may still have its own copy of that
piece: delete it and import the shared one, or a fix made here won't reach
that app. Moving the pin alone is safe; the copies keep working.

While a change to `rx-ui` is being made alongside an app, the app's
branch names the working copy instead, and npm links it:

```json
"rx-ui": "file:../../rx-ui"
```

A linked copy brings its own Svelte, whose types do not match the app's.
To check an app against the components, install them as a release would
be, without saving it:

```bash
npm pack --pack-destination /tmp ../../rx-ui && npm install --no-save /tmp/rx-ui-X.Y.Z.tgz
```

That branch merges only once `rx-ui` is tagged and the tag pinned.

## Developing

`src/fixtures/masks.json` holds small masks with their exact values, written
by `glitchrx-core`: `maskdraw.ts` must draw the same. When the engine's masks
change, write it again there and bring the change to `maskdraw.ts`.
`src/fixtures/parts.json` is the same for each kind of part; `just fixtures`
writes it (`scripts/fixtures`, pinned to an engine tag).

```bash
npm ci
just check    # types (svelte-check) and tests
```

Release: update the CHANGELOG and `package.json`'s version, `just check`,
commit `chore(release): X.Y.Z`, tag `git tag -a vX.Y.Z -m "rx-ui X.Y.Z"`.
