# Changelog

What each release of `rx-ui` changed, for the apps that pin it. SemVer:
before 1.0, a change that breaks an import bumps the middle number.

## 0.2.3 (2026-12-22)

Three pieces photoRx, glitchRx and ScanRx each have a copy of. Nothing
changes in an app that keeps its copies.

- `depth.css` sinks dropdowns as it does text fields. **Replaces** the
  `select` and `select:focus` rules in the app's `depth-*.css` (photoRx's
  share theirs with its search and date fields: those stay).
- `rx-ui/hold`: press and hold, and the held icon button's name.
  **Replaces** the app's `hold.ts`; `.tip-bubble`'s style stays in the app.
- `Handle.svelte` and `rx-ui/pane`: the grabber on a phone's bottom pane.
  **Replaces** the `.handle` button and `grabDown`, `grabMove`, `grabUp` and
  `tapHandle` in photoRx's `Editor.svelte` and in glitchRx's and ScanRx's
  `App.svelte`. The app keeps its grid rows, and shows the handle on phones
  only. ScanRx passes its own `shares` (30, 56, 100).

## 0.2.2 (2026-12-22)

- `depth.css`: scrolling areas are wells. `.scroll-well` on the scroller
  gives it a darker floor; `.lip` on a bar above it and `.lip-up` on one
  below cast the shade over what scrolls; `.well-frame` on the box around
  it, where there is no bar. Nothing changes until an app uses them.
- `EditBar.svelte`: a shade cast up over the list and a lit edge in place
  of its hairline, across the whole panel (it reads the panel's side
  padding from `--pad`).

## 0.2.1 (2026-12-22)

- `EditBar.svelte` fits a phone on touch: its icon keys start at 44 px wide
  and narrow only as far as the bar needs, never under 34. The apps' own
  touch size had pushed Remove past the edge at 390 and 320 px.

## 0.2.0 (2026-12-22)

The first Svelte components: editing a list of steps, the same in every app.

- `Toolbox.svelte`: a card's folded Toolbox; the line under its heading
  stays put, and long headings wrap.
- `EditBar.svelte`: the bar at the foot of the list (select all, Group,
  Smush, Done, duplicate, remove). It fits any panel from 288 px: narrow,
  Group and Smush drop their icons and keep their words.
- `GroupPanel.svelte`: a group's tinted panel, header and foot.
- `ShakeRow.svelte`, `DoneKey.svelte`: the Shake row, the green Done key.
- `words`: the app's word for a step ("step", "jam"), singular and plural.
- `svelte` and `@lucide/svelte` are peer dependencies.

## 0.1.1 (2026-12-22)

- `rx-ui/depth.css`: the family's depth, from ScanRx 0.2.1 unchanged:
  raised surfaces, wells, domed keys and the top bar's tabs (photoRx
  0.17.1). It reads each app's own colors; the README says how to import it.

## 0.1.0 (2026-12-19)

- `rx-ui/tiles`: map tiles for a zoomed picture, for the zoom prefetch
  (photoRx 0.17.0): the grid at each zoom level, the gap a pan leaves,
  the tiles around the view nearest first, a one-at-a-time background
  runner that any edit or zoom stops, and a bounded cache.
