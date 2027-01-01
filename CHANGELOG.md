# Changelog

What each release of `rx-ui` changed, for the apps that pin it. SemVer:
before 1.0, a change that breaks an import bumps the middle number.

## 0.15.1 (2027-01-01)

- **The colors to tap are Gruvbox's own** (`COLORS`), as the apps' theme: cream `#fbf1c7`, ink
  `#1d2021`, red `#cc241d`, green `#98971a` and blue `#458588`. White and the yellow stay.
  What is colored already keeps its color.
- **`INK`** (`rx-ui/paper`): what new words and lines are drawn in, for an app that makes its
  own.

## 0.15.0 (2027-01-01)

- **Settings in categories** (`CategoryPage`, `CategoryCard`, `CategoryPart`): a card for
  each, with its icon and heading, and a way to jump between them: a row of icons on a
  phone, a list of names beside the page on a desktop.
- **One look for each kind of message** (`NoticeDock` and `NoticeCard`, `AskWindow`,
  `Problem`, `Empty`). Mark the app's bars `data-foot` and give the dock
  `over="[data-foot]"`: the cards stand above them.
- **More export sizes** (`ExportSize`): 4K, 11 x 14, 16 x 20, A5 to A3; and your own: pixels
  that it fits in, with either side left free, a percentage, or a print size. New and
  optional: `unit`, `in` or `cm`, and `keep`, where the numbers typed are remembered on the
  device. `Choice` has two more members, `box` and `percent`.
- **Shake and the channel lights center themselves** (`ShakeRow`, `ChannelLed`), without an
  app's styles.
- **A style gallery** (`just gallery`), which is in no app: every approved piece, live.
  `just gallery-build` makes plain files of it.

## 0.14.0 (2026-12-31)

- **The switch key** (`SwitchKey`): the lit on/off key of a group and of what lies on the
  canvas, as one piece, looking as it did. An app's own step card can use it too, and every
  setting: `on`, `label`, `title`, `disabled`, `onclick`; the room for a finger around it
  stays the card's, or a `<label>`'s round the row.
- **Masks' "Read the original photo" is that key** too, no longer a checkbox: an app needs
  no `.switch` class for this package.
- **An icon is in the middle of its raised key** (`depth.css`), not low and to the right. An
  app that moved its icons itself takes that out.

## 0.13.0 (2026-12-28)

- **The list's heading shows that the app is working** (`ListBar`): with `working`, its mark
  and its line glow together, slowly. With `beat` too, the line is a heart monitor: beats
  are drawn along it for as long as the work goes on, the mark glows with their spikes, and
  the flat line sweeps back when it is done. Either finishes what it began, however short the
  work. Pass the app's working signal; without them nothing changes. With reduced motion
  the mark is lit and the line still.

## 0.12.0 (2026-12-28)

- **The crop screen has a Canvas tab,** if the app has `setCropPaper` (`crophost.ts` says
  the rest): a border round the picture, its print size, and shapes and text on it. Needs
  `glitchrx-core`'s `[paper]`, and `PaperLayer` twice round the app's own picture.
- **Straighten is on the Crop tab** now, with its grid while it moves.
- **Masks have letters** (`shape: 'text'`). **The app's part:** `letters.from({ fonts, draw })`
  as it starts, with the server's `/api/fonts` and `/api/letters`; and `text` in whatever it
  does to every part of a mask (turns, tilts). `letters.load(texts)` waits for the outlines, for a turn made outside the editor.
- **What is in the photo and what is on the canvas is one list** there, if the app has
  `cropSteps` and `setCropSteps`: the Photo row opens to show the shapes and texts among
  the steps, and a drag, or a switch on each, moves them out of it and into it. Other steps
  are only names. `layers` has the logic, with `insideOf` and `stepsFrom` for the app's
  part. Needs the engine's `shape` step. The list runs as the steps do, the last on top.
- **A text or shape in the photo keeps up with the finger** that moves it: `ThingLayer` draws
  it, over a picture without it. **The app's part:** `onlift` on `ThingStage`, and
  `holdCropStep` and `heldStep` for the crop screen (`crophost.ts`).
- **The canvas's Size has the image, its border and the canvas** as numbers to type.
- **An export has a size:** `ExportSize` (a print, for the web, or whole) with `exportsize`.
  **The app's part:** send its `print` with the export, and size the recipe by it.
- **A text is called by its words** (`thingName`), a shape by its kind.
- **A tap on the picture finds what is there:** `thingUnder`, `ontap` on `ThingStage`, and
  `open` in `cropping`, for the crop screen to start on the Canvas tab with it in hand.
- **A row dragged over a group's edge waits there a moment** (`crosswait`), and longer when
  the list scrolled under it, so it no longer jumps between the last place in it and the
  first under it.
- **`EditBar` ends with Done,** and the trash can is before Duplicate.
- A text's size is a whole number, in thousandths of the photo's longer side.
- New: `letters` and `paper` (the plain logic, as the engine's), `paperdraw`,
  `PaperLayer`, `TextCard`, `ShapeCard`, `ThingStage` (a text or shape on the photo), `FontRow`, `Swatches`,
  `CanvasStage`, `CanvasSize` and `CanvasTray`.

## 0.11.0 (2026-12-27)

- **A group is a tray,** sunk in the list with its cards standing in it, in place of the
  green panel. Its switch is the cards' lit key. Its opacity and Add mask are on one line
  under its name, above the cards. New: `foot` on `GroupPanel`, for the app's own keys
  beside Ungroup, and `--tray-ink` in `depth.css`. Nothing for the app to do.
- **A group's header can be held** for Edit mode, with the group in the hand, as a card's.
  **The app's part:** `lift` on `GroupPanel`: `liftInto({ kind: 'group', id }, …)`.

## 0.10.0 (2026-12-27)

- **Breaking: every mask is in Masks**, whoever asked for it. A step uses one from there;
  making one from a step's card names it after the step, and duplicates of a step share it.
  A step's own mask from an older setlist joins the list as it is opened. **The app's part** (`maskhost.ts` says each):
  - `addComponent` and `pasteMaskOps` on a step make a listed mask and open that;
  - new: `maskListOpen`, `takeOffMask`, `maskDraft`, `splitMask`, and `on` and `from` in
    `maskTarget`; `quickMask` is now `unlinkMask`; `saveMask` is gone from the host;
  - a mask key of its own that shows and hides `MaskList`, which goes above the steps'
    title bar and has no heading any more.
- **The mask screen's header:** the name, a tap to rename it, and under it what the mask is
  on. A new name for a mask on several steps asks: rename it on all, or save a new mask for
  this step, which takes the changes made since it was opened and leaves the other as it was. The trash can is a key, and offers to take the mask off or delete it.
- **Breaking: color and brightness parts in Masks read what they say,** the original photo or
  the picture at the step, with their switch there too. Only a Collage's cut always reads the
  original. **The app's part:** `glitchrx-core` 0.13.0; `maskPictures.step` for a listed mask
  (`maskhost.ts` says of which step); and for lists the app saves itself, `savedLists` as it
  reads them and `lists_version: LISTS` as it writes, so older ones still read the original.
- **A name being typed stays clear of the iPhone's keyboard.** New: `keyboard`. **The app's
  part:** `clearOfKeyboard()` as it starts, for every field it has.
- **A step's card** shows the photo's masks first under Add mask, and its trash can asks.
- `ConfirmKeys` can wrap the app's own key (`key`), be a bare icon (`flat`), and act at once
  when there is nothing to lose (`sure`).
- **The crop screen's Cancel asks** when something changed. **The app's part:** `cropDirty`.
- `lists`: new `usersOf` and `usedOnce`; `quickMask` is now `unlinkMask`.
- Fixed: leaving the app in the middle of a drag left the row, or the smush line, stuck on
  the screen. It goes back to where it was; a touch the system takes no longer smushes.

## 0.9.0 (2026-12-27)

- New: `Magnifier.svelte`, a round lens that shows what a finger covers. It draws the
  stage's pictures, or takes the page's own elements as children, for a picture under a
  perspective transform. **Replaces** a pipette's own loupe in an app that has one.
- **Masks: every handle, a pen's points and a loop have it,** not only small brushes. It
  looks at the handle itself, which a finger holds off-center. For a finger or a pen; a
  mouse no longer gets one, except on a color range.
- **The crop screen has it** on the frame's corners and edges, and on the end of a line
  drawn in Perspective.
- **Breaking:** `ToolState.magnify` is now `magnifier`, on by default; the old choice is
  not carried over. **The app's part:** its Settings switch, whose words should say it is
  for fine work, not only brushes. The crop screen reads it from the host's `tool`, if
  there is one.
- **The list's heading is bigger** (20 px), with a line from it to the keys (`.title-line`
  in `depth.css`, for an app's own headings too).
- New: `StairsMark.svelte` and `EaselMark.svelte`, and `ListBar`'s `Icon`, a mark before the
  heading. **The app's part:** pass `StairsMark` for Steps.

## 0.8.5 (2026-12-27)

- New: `hoverscroll`, a sideways row that a mouse moves by resting near its end, or by its
  wheel (the add tab's). **Replaces** the apps' own `lib/hoverscroll.ts`. The row now waits
  0.3 s, comes up to speed slowly, and goes a third slower. It used to jump under a mouse
  that came in across its end.

## 0.8.4 (2026-12-27)

- **Collage: specks take no touches.** A cut by color has specks all over the photo, and
  a finger or a pinch near one moved or sized the copy, or pulled out another, instead
  of panning or zooming. Only parts at least a twentieth of the largest one's size can
  be taken hold of now. The specks still show and are still copied.
- **Collage's Cuts and Move change only when pressed.** They used to turn on by
  themselves, so a press turned off what had just come on. **The app's part:**
  `stopCollage` ends either mode (Cuts no longer leads to Move), `hasPieces` counts only
  a piece with something drawn in it (Move came too early, and pressing it dropped the
  cut), and adding a Collage starts neither mode.
- Collage's Cuts and Move are icons alone; a hold or the mouse shows their names. The
  copies' tiles are in the card from the start: one tapped starts Move with it in hand.
  **The app's part:** `collageCard`, the step `collagePieces` and `pile` are of, which
  may be one whose card is only open. Its cuts are then loaded as the card opens and
  kept until it closes, so Cuts and Move start at once. A tile pulses until its
  picture comes. An app does well to ask for small cuts while cutting: every change
  makes another, for a tile and an outline.
- **A tap on a card just opened lands where the finger is, on iOS.** `toTop` asked for
  more than the pane could scroll when the last card is short. Safari drew the list past
  its end but placed taps as if it had stopped, so a key near the top of the card folded
  it. `within` (`scroll`) keeps any such scroll inside the pane.
- Starting on a Collage scrolls only the panel, not the page round it (iOS).
- **A mask made of a Collage's copies opens about four times quicker.** Its outline was
  drawn again for every copy, and every copy looked at the whole screen. The mask screen
  also opens before the mask is drawn, not after. **The app's part:** `drawingMask`, to
  show its working line at once meanwhile. The line has to glide by `transform`: by
  `left` it stands still while the page is held up.
- **One trash can on the mask screen**, beside Done, and it asks first: it turns into
  Remove part, Delete mask, or both, for 5 seconds. A listed mask that something uses
  still cannot be deleted. On a desktop the parts keep theirs, in their list.
- The Masks card's header no longer turns gray under the mouse, as the steps' do not; its
  plus is a rounded rectangle there, not a circle.
- New: `ConfirmKeys.svelte`, a key that asks in place before it acts.

## 0.8.3 (2026-12-26)

- The Masks card's chevron stays at the end of its row, open or folded. The plus comes
  in before it, where it used to push it aside.

## 0.8.2 (2026-12-25)

- **Deleting a step** is one movement: `closegap` (`closeGap(cards, well, remove)`). The
  card slips off to the left and fades while the list closes its gap, groups and the
  scroll position keeping up. Only what the pane shows of a long card is animated.
  `cards` are the `<li>`s, `well` the box that scrolls, and the list's own `animate:flip`
  can stay. **Replaces** photoRx's `lib/slideaway.ts` and glitchRx's `lib/closegap.ts`.

## 0.8.1 (2026-12-25)

- The smush line has no hold: its handle takes a finger at once. A finger that moved
  before the hold was up scrolled the list instead. A swipe that starts on the handle
  no longer scrolls the list.

## 0.8.0 (2026-12-25)

- **The crop screen,** `CropScreen.svelte`, with Crop, Straighten, Perspective and
  guided lines, from photoRx's. It takes `host` (what `crophost` lists). Its angle and
  tilts are `SliderRow`s, not ruler dials. The page tilts the picture itself, so an app
  makes one picture, without the tilts, for all three. **Replaces** the apps'
  `CropTool.svelte`, and photoRx's `GeometryTool.svelte` and `Ruler.svelte`.
- `crop` (ratios and whole pixels) and `tilt` (the engine's tilt as a matrix, and a
  picture moved by one). **Replaces** the same functions in the apps' `lib/canvas.ts`,
  `lib/view.ts` and photoRx's `lib/upright.ts`.
- `XMark.svelte`, the close cross. **Replaces** the apps' own.
- **Arrow keys on every slider:** one value a press, ten with Shift, on the slider last
  clicked; left and right also on the one under the mouse. A slider with several
  positions to a value says what each reads with the new `at`, or a press may show
  nothing. An app whose own window listener takes the arrows in the capture phase asks
  `underMouse.active(e)` (`slider`) first.
- The smush line dragged past its pane stays at the pane's edge, in sight, and the
  list scrolls all the way up. It stopped with the line hidden above the pane, where
  moving the finger scrolled the list and not the line.
- The line follows the finger on its handle, not another one resting on the screen.
- A finger holds the line 0.15 s before it moves, not 0.25.
- `edgescroll` has `showing`, what shows of a pane.

## 0.7.0 (2026-12-25)

- **Drag to group,** in the edited list: `dragrows` (`dragRows`, an attachment for
  the list) with its rules in `dragorder`. A finger holds a row for 0.2 s and it
  lifts, by its `.grip` too, so a scroll that starts there scrolls (take
  `touch-action: none` off the app's grip); a mouse drags from anywhere on the row.
  Between rows it reorders; resting on a step or a group's header lights it, and
  letting go groups them; past its group's edge it leaves. A setlist's group
  (`locked`) moves whole and takes nothing in. Escape puts it back. **Replaces** the
  apps' own dragging in `StepEditList.svelte`, and the hold there that left Edit mode.
  `liftInto`, for a card's header in place of `hold`: held 0.3 s, it opens the edited
  list with that card's row already lifted, under the same finger.
  The looks are in `depth.css`: `.drag-gap` and `.drag-over`, set by the app, and the
  copy under the finger.
- `SmushLine.svelte`, from the apps' own copies: **delete yours.** It takes `host` (the
  app), `words`, `list` and `blocks`. New: while it is dragged every card and group
  folds to its header, and they open again as they were.
- `SliderRow`'s `title` shows on the name too, in place of `help`, for a setting that
  has no (i).
- `scroll`'s `keepStill` and `toTop`: a card tapped open stays where it is while the
  others fold, then slides to the top of its pane (glitchRx opens one step's card at a
  time).
- `MaskToggle` is a hardware key, its mask lit while the mask is used, in place of the
  green chip.
- `ListBar`'s Edit key no longer says that holding a step leaves Edit mode.

## 0.6.1 (2026-12-25)

- A key whose icon is its light (`.raised.glow`) is a dim green while off, not
  gray, which read as a key that cannot be used. Gray is for `:disabled` alone.
- `ListBar.svelte`: the list's title bar, with its fold and edit keys, from the
  apps' own copies. A smush is a line under the name, and a tap shows what went
  in and Unsmush, so it has no card of its own: **delete your
  `SmushedCard.svelte`** (its `compact` in the edit list too).
- `SliderRow` fits its card: the name column is the card's longest name, the
  value column the longest value its sliders can reach, and the sliders take the
  rest. The rows do it themselves (`rowfit`, from glitchRx): **delete your
  `rowfit.ts`, `fitNames` and the CSS on `.slider-row`.** Give a row its value's
  most characters, `chars` (`valueChars` for a parameter). A card is an
  `article`, an `li` or a `.card`.

## 0.6.0 (2026-12-25)

- **Every slider on one line:** `SliderRow.svelte`, a setting's name, slider and
  value in one 36 px row, as photoRx's Raw toolbox has them. The value can be
  typed (`field`), holding the name peeks at the default (`onpeek`), and an
  explanation is behind a tiny (i) (`help`; `InfoKey.svelte` alone, for a control
  that is not a slider). A container with a gap says it as `--row-gap`, so rows
  follow one another without it. `MaskSection` and `MaskScreen` use it.
- `RangeInput.svelte`: the slider, from the apps' own copies. **Delete yours.**
  Only a finger snaps to the default now: the arrow keys could not leave it.
- `AddMaskKey.svelte`: Add mask is a plus and the mask on a hardware key, lit
  while the step has a mask in use. It needs `depth.css`'s `.raised.glow`.

- The rest of the mask engine's parts, with their controls: **Ellipse** (in place
  of Radial), **Loop**, **Color range** (`BandRange.svelte`, `maskcolor`), a mask
  from a **Collage piece**, **Grow**, **Flow** and **pen pressure**.
- **Masks:** `MaskList.svelte`, the setlist's named masks as a card over the
  steps. A mask is saved to it from its section or its screen, used by any step,
  changed for all of them, or made a quick mask again. `lists` has the rules
  (`saveMask`, `quickMask`, `useOf`, `usable`), and `dropUnused` also gives back
  each mask's new `number`.
- `MaskAdd.svelte`: two rows of icon keys, drawn and found, then masks and pieces
  when there are any. `MaskThumb.svelte`: what a mask covers, small.
- **The app's store (`maskhost`) changes.** `maskLight` is gone. New:
  `maskLists`, `maskPictures` (the photo as the step gets it and as the original,
  small), `maskCanvas` (optional), `colorPin`, `maskTarget.number` and `.listed`,
  `grow` in `setOpsBlend`, `maskUsers`, `saveMask`, `quickMask`, `editMask`,
  `newMask`, `renameMask`, `removeMask`. `addComponent` and `cutPiece` take a
  `Start`: a shape, or the mask or piece to use.
- `drawMask` and `MaskView` take what a mask reads (`Reads`): the lists, the
  pictures and the refined edges.
- `just fixtures` writes `src/fixtures/parts.json` with the engine itself.

## 0.5.0 (2026-12-25)

- Collage's controls: `CollageCard.svelte` (in the step's card: Cuts, then
  Move, and what each needs) and `CollageStage.svelte` (on the photo). A step
  has many pieces, each with a mask of its own, and their copies lie in one
  pile. The app's store has the members of `collagehost` beside those of
  `maskhost`.
- `MaskScreen`: `inline`, for a card: the parts and their settings, without
  the header.
- `MaskSection`: `maskable={false}`, for a step whose mask means nothing
  (Collage): opacity alone, and a mask it already has.
- **Refine:** a mask part settles onto the photo's own edges. A slider beside
  Feather, for an app whose store has `maskEdges`: each refined part as the
  engine draws it, by its `shapeKey`. Until one comes, the part is drawn plain.
- `ChannelLed.svelte`: a color channel's light, for the keys that pick one.
- The mask's add menu is one row of icon keys, as are the parts in a phone's
  strip. A lone part has no sign.
- `collage`: where a copy lands, and what a drag makes of it.
- `lists`: the types of a setlist's named masks and pieces, and every change
  to those lists. Replaces glitchRx's `lists.ts`.

## 0.4.0 (2026-12-24)

- `MaskSection.svelte` is a plain section of the card, no longer inside a
  Toolbox: opacity, the mask's parts, and Add mask, always in sight, under a
  hairline and padding of its own. With no mask there is only the Add mask
  key. **Drop** `open`, `ontoggle` and `tag`, and the app's store of which
  ones are open.
- `Toolbox.svelte` stays, for an app's other settings.
- `GroupPanel.svelte`: the `toolbox` snippet is now `blend`.
- `DoneKey.svelte` is a gray key with a green check, 34 px high in a 44 px
  target, in every header; in `EditBar.svelte` it is as high as its
  neighbours. `MaskScreen`'s header is 44 px high with its keys centered; an
  app's own headers with a Done should match (`min-height: 44px`, no padding
  above or below).
- `MaskScreen`: In and Out (and Intersect) are keys under the part's tabs,
  always one tap away, and no longer a tab of their own. They say only "In"
  and "Out". Copy, cut and paste are at the foot of Edge on a phone.
- `depth.css`: `.one-pane`, for a pane of one color from its handle down.
  Nothing changes without the class. `.raised.glow`, a hardware key whose
  icon lights (`.lit`, or pressed) in place of an LED; with `.opens`, for a
  key that opens a screen, only when `.lit`.
- `mask`: the parts `glitchrx-core` 0.12.0 added, `ellipse`, `color`, `mask`
  and `piece`, with names and icons, so a list no longer shows blank rows.
  They are not drawn in the browser yet and have no controls. **Replaces**
  the apps' `NewMaskOp` and `ColorPin`. `newComponent` and the host's
  `addComponent` take `NewShape`, the kinds the add menu starts.

## 0.3.0 (2026-12-24)

The mask tools, moved here from the apps and rebuilt around the real mask.

- `MaskPainter.svelte` draws the mask itself in the browser, with the
  engine's math: hardness, opacity, feather, how parts join and Paint out all
  show under the finger, and nothing changes on lifting. The app no longer
  asks its server for the mask's picture, only, for a brightness part, for
  how bright the picture is (`maskLight`). The cursor's ring fades as the
  brush does; a small brush can have a magnifier (`tool.magnify`). What is
  dragged stops at the photo's edge.
- `MaskScreen.svelte`: a mask is worked on in the panel's place, with views
  (color, black and white, cutout) and four colors. Each part paints in,
  paints out or intersects (`MaskKind`); this replaces both the whole mask's
  Paint in / Paint out and Add / Subtract. The first part says whether the
  mask starts from nothing or from everything. Saved masks read as they are:
  `kindOf`, `plainOps`, `fromPlain` and `withKind` in `mask` translate to
  the setlist's `invert` and modes.
- `MaskSection.svelte`: opacity and the list of parts in a step's Toolbox.
- `mask`, `shapes`, `slider`, `scroll`, `maskdraw`, `maskview`, `maskhost`,
  `MaskToggle.svelte`, `DualRange.svelte`.
- **Replaces** the app's `MaskPainter`, `MaskToggle`, `Slashed` and
  `DualRange` components, all of `BlendSection` but its wiring, and its
  `mask.ts`, `shapes.ts`, `slider.ts` and `scroll.ts` with their tests; the
  mask types in `types.ts`; `OFF_PATHS` in `icons.ts`; and the store's
  `refreshMask`, `maskUrl`, `maskRevision` and `paintedRevision`.
- **To wire it:** give the store `maskLight`, `maskTarget.name` and
  `setMaskOpKind` (for `setMaskOpMode`); copy parts with `plainOps`, and put
  them in or take them out through `fromPlain`. Show
  `MaskScreen` in the panel while there is a `maskTarget`, and pass
  `MaskPainter` `canvas`: where a feather stops, the crop in glitchRx (it
  crops first), the whole photo in photoRx. With the mask hidden
  (`tool.show` off), the stage shows the original while the photo is held.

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
