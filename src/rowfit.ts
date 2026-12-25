// How wide a card's one-line settings (SliderRow) make their name and value
// columns, so that the sliders get the rest. From glitchRx, where each card
// fits its own: the name column is its longest name, measured, and the value
// column the longest value its sliders can reach, not the one shown now, so a
// slider never moves or resizes under the finger that drags it.
//
// The rows do this themselves: each joins the card around it.
import { percentScale, pxScale, rowsScale, SLIDER_STEPS, sliderScale, type SliderScale } from './slider';

/** What is known of a setting: enough to say how long its values get. */
export interface Valued {
  kind: string;
  min?: number | null;
  max?: number | null;
  default: string;
}

/** Characters in the longest value a scale gives, kept for each scale. */
const known = new Map<string, number>();
function longest(key: string, scale: () => SliderScale): number {
  let n = known.get(key);
  if (n === undefined) {
    const s = scale();
    n = 0;
    for (let t = 0; t <= SLIDER_STEPS; t++) n = Math.max(n, String(s.fromSlider(t)).length);
    known.set(key, n);
  }
  return n;
}

/** Characters the value of `spec` may need: at any place of its slider, and as
 *  it is now (a typed one can be longer). */
export function valueChars(spec: Valued, value: string = spec.default): number {
  let n = 0;
  if (spec.kind === 'int' || spec.kind === 'float') {
    const [min, max, int] = [spec.min ?? 0, spec.max ?? 1, spec.kind === 'int'];
    n = longest(`${min} ${max} ${int}`, () => sliderScale(min, max, int));
  } else if (spec.kind === 'size') {
    const unit = /(%|px|rows?)\s*$/.exec(value)?.[1];
    if (unit === '%') n = longest('%', () => percentScale) + 1;
    else if (unit === 'px') n = longest('px', () => pxScale) + 2;
    else if (unit) n = longest('rows', () => rowsScale) + 4;
  } else return 0;
  return Math.max(n, value.length);
}

/** A row's part in its card: its name's box, and its value's most characters
 *  (0 when it has none, or takes a width of its own). */
interface Row {
  name: HTMLElement;
  chars: number;
}
const cards = new WeakMap<Element, Set<Row>>();

function fit(card: HTMLElement, rows: Set<Row>) {
  let [wide, chars] = [0, 0];
  for (const row of rows) {
    wide = Math.max(wide, row.name.getBoundingClientRect().width);
    chars = Math.max(chars, row.chars);
  }
  // Nothing to measure while it is not shown (a closed sheet).
  if (wide) card.style.setProperty('--name-w', `${Math.ceil(wide)}px`);
  // Letters and signs are wider than the digits a `ch` is.
  if (chars) card.style.setProperty('--value-w', `calc(${chars}ch + 0.5em)`);
}

/**
 * For a row's element: its card (the nearest `article`, `li` or `.card`) keeps
 * `--name-w` and `--value-w` at what its rows need. The observer calls before
 * the page is painted: when the row comes, when its name changes, when the
 * card is shown and when the font is in.
 */
export function fitRow(chars: number): (row: HTMLElement) => (() => void) | void {
  return (el) => {
    const card = el.closest<HTMLElement>('article, li, .card');
    const name = el.querySelector<HTMLElement>('.name');
    if (!card || !name) return;
    const rows = cards.get(card) ?? new Set<Row>();
    cards.set(card, rows);
    const row = { name, chars };
    rows.add(row);
    const seen = new ResizeObserver(() => fit(card, rows));
    seen.observe(name);
    return () => {
      seen.disconnect();
      rows.delete(row);
      if (rows.size) fit(card, rows);
    };
  };
}
