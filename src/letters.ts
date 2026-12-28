// Text as the engine sets it. The app's server gives each text as an outline
// in its own font (`Text::sketch` in glitchrx-core), so the page draws what the
// render has, needs no font files, and can move and scale a text without asking
// again: an outline depends only on the words, the font, the spacing, the
// alignment and the width in ems.
//
// The app names its two requests once, as it starts:
//   letters.from({ fonts: () => api.fonts(), draw: (texts) => api.letters(texts) });

import { createSubscriber } from 'svelte/reactivity';

/** Words, and how they are set (the engine's `text::Text`). `at` is the box's
 *  top left, in shares of the picture's width and height; `size` and `width`
 *  are shares of its longer side. */
export interface Text {
  words: string;
  font: string;
  size: number;
  at: [number, number];
  width: number;
  spacing?: number;
  align?: Align;
}

export type Align = 'left' | 'center' | 'right' | 'justify';

/** The letters as an SVG path, UNITS to the em; the sizes in ems. */
export interface Sketch {
  path: string;
  width: number;
  height: number;
}

export const UNITS = 16384;

export interface Font {
  id: string;
  name: string;
  kind: string;
  /** Whether it has a bold and an italic of its own. */
  bold: boolean;
  italic: boolean;
  /** Its name, drawn in it. */
  sketch: Sketch;
}

export interface Drawn {
  sketch: Sketch;
  /** Letters that no font has, which are left out. */
  missing: string;
}

export interface LettersFrom {
  fonts: () => Promise<Font[]>;
  draw: (texts: Text[]) => Promise<Drawn[]>;
}

/** What an outline depends on: two texts with the same one look the same. */
export const lettersKey = (t: Text): string =>
  JSON.stringify([t.words, t.font, t.spacing ?? 1.2, t.align ?? 'left', (t.width / t.size).toPrecision(10)]);

/** Outlines kept at most; the oldest go first. */
const KEPT = 300;

export class Letters {
  // What reads `fonts`, `of` or `arrived` is drawn again as they come. (Not
  // runes, which a plain test could not run.)
  private changed = () => {};
  private readonly watch = createSubscriber((update) => {
    this.changed = update;
  });
  private all: Font[] = [];
  private server: LettersFrom | null = null;
  private kept = new Map<string, Drawn>();
  private wanted = new Map<string, Text>();
  /** Asked for now: not again meanwhile. */
  private asked = new Set<string>();
  private asking = false;

  from(server: LettersFrom): void {
    this.server = server;
  }

  /** All fonts, once they came. */
  get fonts(): Font[] {
    this.watch();
    return this.all;
  }

  /** Read to be run again whenever outlines arrive. */
  arrived(): void {
    this.watch();
  }

  /** Ask for the fonts, the first time something needs them. */
  loadFonts(): void {
    if (this.all.length || this.asking || !this.server) return;
    this.asking = true;
    this.server
      .fonts()
      .then((f) => {
        this.all = f;
        this.changed();
      })
      .catch(() => {}) // the next card that opens asks again
      .finally(() => (this.asking = false));
  }

  /** A text's outline, or null while it is on its way. */
  of(t: Text): Drawn | null {
    this.watch();
    const key = lettersKey(t);
    const has = this.kept.get(key);
    if (has) {
      this.kept.delete(key); // to the end: used last
      this.kept.set(key, has);
      return has;
    }
    if (!this.asked.has(key)) {
      if (!this.wanted.size) queueMicrotask(() => void this.ask());
      this.wanted.set(key, { ...t, at: [0, 0] });
    }
    return null;
  }

  /** Have these texts' outlines here, for what works them out at once. */
  async load(texts: Text[]): Promise<void> {
    const missing = texts.filter((t) => !this.kept.has(lettersKey(t)));
    if (!missing.length || !this.server) return;
    const drawn = await this.server.draw(missing.map((t) => ({ ...t, at: [0, 0] })));
    missing.forEach((t, i) => this.kept.set(lettersKey(t), drawn[i]));
    this.changed();
  }

  private async ask(): Promise<void> {
    const batch = [...this.wanted];
    this.wanted.clear();
    if (!this.server || !batch.length) return;
    for (const [key] of batch) this.asked.add(key);
    try {
      const drawn = await this.server.draw(batch.map(([, t]) => t));
      batch.forEach(([key], i) => this.kept.set(key, drawn[i]));
      for (const key of this.kept.keys()) {
        if (this.kept.size <= KEPT) break;
        this.kept.delete(key);
      }
      this.changed();
    } catch {
      // The server is away, or refused one: the next change asks again.
    } finally {
      for (const [key] of batch) this.asked.delete(key);
    }
  }
}

export const letters = new Letters();

/** A new text in the middle of `within` (shares of a `w` x `h` picture). */
export function newText(words: string, w: number, h: number, within = { x: 0, y: 0, w: 1, h: 1 }): Text {
  const long = Math.max(w, h);
  const wide = (within.w * w * 0.8) / long;
  const size = Math.min(0.08, wide / 5);
  return {
    words,
    font: 'young-serif',
    size: round(size),
    at: [round(within.x + within.w * 0.1), round(within.y + within.h / 2 - (size * 1.2 * long) / h / 2)],
    width: round(wide),
    align: 'center',
  };
}

const round = (v: number) => Math.round(v * 1e5) / 1e5;
