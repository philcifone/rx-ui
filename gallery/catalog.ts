// What the gallery shows: each approved piece, by name, and when to use it. Its demo
// is demos/ and its name in small letters (`file`). A piece the package exports is either here or in LATER
// (catalog.test.ts sees to it), so a new one cannot be forgotten.

export interface Piece {
  name: string;
  /** What it is, and when to use it. */
  when: string;
  /** What to import; a class of the app's own style sheet has none. */
  from?: string[];
  /** It floats over the page, which is then this high. */
  floats?: number;
  /** It lives in the editor, whose styles it needs round it. */
  editor?: boolean;
}
export interface Group {
  id: string;
  name: string;
  pieces: Piece[];
}

/** "A key that asks": a-key-that-asks */
export const file = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const svelte = (...names: string[]) => names.map((n) => `rx-ui/${n}.svelte`);

export const GROUPS: Group[] = [
  {
    id: 'messages',
    name: 'Messages',
    pieces: [
      {
        name: 'Passing news',
        when: 'Something went fine: saved, duplicated, downloading. It goes by itself after a few seconds, or at a tap. Never for something that failed.',
        from: svelte('NoticeCard', 'NoticeDock'),
        floats: 210,
      },
      {
        name: 'Something to know',
        when: 'It waits for OK. Red mark: something asked for did not happen. Green mark: nothing failed, but you should know.',
        from: svelte('NoticeCard', 'NoticeDock'),
        floats: 260,
      },
      {
        name: 'Waiting',
        when: 'The app is busy, on a page with no path to say it in. The line fills when it is known how far along the work is, and moves when it is not.',
        from: svelte('NoticeCard'),
      },
      {
        name: 'A question',
        when: 'Before something that needs an answer. The title is the question, the keys are at its foot. Red only for what cannot be undone. For something small, a key that asks.',
        from: svelte('AskWindow'),
        floats: 330,
      },
      {
        name: 'A key that asks',
        when: 'For something small to take away or stop: a tap turns the key into what it would do, for a few seconds. No window.',
        from: svelte('ConfirmKeys'),
      },
      {
        name: 'What went wrong',
        when: 'In a form or a window: by the key that was pressed, or right under the field to put right. Try again only where that could help.',
        from: svelte('Problem'),
      },
      {
        name: 'Nothing here',
        when: 'A whole page with nothing on it, and the key that helps. Not an error. A list or a panel has one small gray line instead.',
        from: svelte('Empty'),
      },
    ],
  },
  {
    id: 'settings',
    name: 'Settings',
    pieces: [
      {
        name: 'Categories',
        when: 'A long page of settings. A row of icons to jump by on a phone, a list of names on a desktop. Short windows need only the cards.',
        from: svelte('CategoryPage', 'CategoryCard', 'CategoryPart'),
        floats: 520,
      },
      {
        name: 'A card of settings',
        when: 'What belongs together, under its icon and heading. A label for each part, and what it is about behind the (i), so the page stays quiet.',
        from: svelte('CategoryCard', 'CategoryPart'),
      },
      { name: 'Switch', when: 'On or off, at once. A <label> round the whole row gives a finger the room.', from: svelte('SwitchKey') },
      {
        name: 'Slider', editor: true,
        when: 'A number on one line. Rows in a card line up. With a field, its value can be typed; what it does is behind the (i).',
        from: svelte('SliderRow', 'InfoKey', 'RangeInput'),
      },
      { name: 'Two-ended slider', editor: true, when: 'A range: from here to there.', from: svelte('DualRange') },
      { name: 'Segmented control', when: 'One of two to five, all in sight. More than that is a menu.' },
      { name: 'Color', editor: true, when: 'A few to tap, and any other from the system’s picker.', from: svelte('Swatches') },
      {
        name: 'Export size', editor: true,
        when: 'How large an export is made: whole, for a screen, for a print, or your own. It says what comes out, and never enlarges.',
        from: svelte('ExportSize'),
      },
    ],
  },
  {
    id: 'keys',
    name: 'Keys',
    pieces: [
      { name: 'Keys', when: 'Green is the one thing the window is for, once. Plain for the rest, small inside a row, red only for what cannot be undone.' },
      { name: 'Window head', when: 'X, what it is, and the key that does it. A window with nothing to do has its title at the left and the X at the right.', from: svelte('XMark') },
      { name: 'Done', when: 'How a mode is left: editing the list, a mask, the crop. Not for closing a window.', from: svelte('DoneKey') },
    ],
  },
  {
    id: 'editing',
    name: 'Editing',
    pieces: [
      {
        name: 'List heading', editor: true,
        when: 'Over the steps: its name, and the keys that fold and edit them. While the app works, its mark and line glow.',
        from: svelte('ListBar', 'StairsMark', 'EaselMark'),
      },
      { name: 'Shake', editor: true, when: 'glitchRx only: random settings for one step, on a row over the settings it changes.', from: svelte('ShakeRow') },
      { name: 'Mask switch', editor: true, when: 'A mask used or not, on a step, a group or one part of the mask.', from: svelte('MaskToggle', 'AddMaskKey') },
      { name: 'Channel lights', editor: true, when: 'On the key that picks a color channel: lit where something is set.', from: svelte('ChannelLed') },
    ],
  },
];

/** Approved and in use, and not shown yet: each needs a photo, or an app's store, to
 *  stand on. */
export const LATER: { name: string; what: string }[] = [
  { name: 'CropScreen', what: 'Crop, turn, straighten, perspective, and the canvas' },
  { name: 'CanvasStage', what: 'The canvas under the fingers' },
  { name: 'CanvasSize', what: 'The canvas’s size' },
  { name: 'CanvasTray', what: 'What is on the canvas' },
  { name: 'PaperLayer', what: 'The canvas round the picture' },
  { name: 'MaskScreen', what: 'The screen a mask is worked on' },
  { name: 'MaskPainter', what: 'The mask tools on the photo' },
  { name: 'MaskSection', what: 'A card’s mask, its opacity and parts' },
  { name: 'MaskList', what: 'Every mask the photo has' },
  { name: 'GroupPanel', what: 'A group of steps' },
  { name: 'EditBar', what: 'The bar under the list being edited' },
  { name: 'SmushLine', what: 'The line dragged to smush steps' },
  { name: 'Toolbox', what: 'A card’s folded extra settings' },
  { name: 'Handle', what: 'The grabber on a phone’s pane' },
  { name: 'Magnifier', what: 'The round lens' },
  { name: 'CollageCard', what: 'A collage step’s pieces' },
  { name: 'CollageStage', what: 'Those on the photo' },
  { name: 'TextCard', what: 'A text’s settings' },
  { name: 'ShapeCard', what: 'A shape’s settings' },
  { name: 'FontRow', what: 'Choosing a font' },
  { name: 'ThingLayer', what: 'Texts and shapes on the picture' },
  { name: 'ThingStage', what: 'Moving them' },
];
