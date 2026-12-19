// Map tiles for a zoomed picture: the shared part of the zoom prefetch
// (photoRx 0.17.0, its docs/briefs/zoom-prefetch.md).
//
// Zoomed in, an app shows a soft picture enlarged with sharp pieces laid
// over it, each piece part of the full-resolution render. This module
// decides which pieces to ask for next, the way map viewers do: a fixed
// grid of square tiles over the picture at each zoom level, so a tile made
// once is found again by any later view at that level, and the tiles
// around the view asked for one at a time, nearest the middle first.
//
// Plain TypeScript, no framework: each app wires it into its own store and
// stage. Rectangles are fractions of the picture's width and height (0 to
// 1), as the apps' zoom math and mask positions are.

export interface Size {
  w: number;
  h: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A tile's side, in screen pixels. Big enough that a filter's margin and
 *  a request's overhead stay small next to it, small enough that one
 *  renders in tens of milliseconds. */
export const TILE = 512;

/** How far past the view the tiles reach, as a share of the view's side
 *  on each side: 0.5 is half a screen each way, four times the pixels. */
export const REACH = 0.5;

/** Rectangles closer than this count as touching (float rounding). */
const EPS = 1e-6;

/** The tile grid over a picture at one zoom level. */
export interface Grid {
  /** Screen pixels per picture pixel, at most 1: a server never enlarges,
   *  so every zoom from 100% up shares one level, and its tiles. */
  level: number;
  /** The level as a string, for comparing and keying. */
  key: string;
  cols: number;
  rows: number;
  /** One tile, as fractions of the picture. */
  cell: Size;
  /** The picture, in its own pixels. */
  picture: Size;
}

/** The level a view shows: screen pixels per picture pixel, capped at 1. */
export function levelOf(screenPerPicture: number): number {
  return Math.min(1, Math.max(1e-3, screenPerPicture));
}

/** The level written for keys: four decimals, so float noise is one level. */
export const levelKey = (level: number): string => levelOf(level).toFixed(4);

/** The tile grid over a `picture` (its own pixels) at `level`. */
export function grid(picture: Size, level: number, tile = TILE): Grid {
  const l = levelOf(level);
  // One tile covers this many picture pixels.
  const span = tile / l;
  const w = Math.max(1, picture.w);
  const h = Math.max(1, picture.h);
  return {
    level: l,
    key: levelKey(l),
    cols: Math.max(1, Math.ceil(w / span - EPS)),
    rows: Math.max(1, Math.ceil(h / span - EPS)),
    cell: { w: span / w, h: span / h },
    picture: { w, h },
  };
}

/** One tile of a grid: where it is, its key, and its part of the picture. */
export interface Cell {
  col: number;
  row: number;
  /** Unique within the app's pieces: the level, then column and row. */
  key: string;
  /** Clipped to the picture, so the last column and row may be narrower. */
  rect: Rect;
}

export function cell(g: Grid, col: number, row: number): Cell {
  const x = col * g.cell.w;
  const y = row * g.cell.h;
  return {
    col,
    row,
    key: `${g.key}:${col},${row}`,
    rect: { x, y, w: Math.min(1, x + g.cell.w) - x, h: Math.min(1, y + g.cell.h) - y },
  };
}

/** A tile's size in screen pixels: what to ask the server for. */
export function pixels(g: Grid, c: Cell): Size {
  return {
    w: Math.max(1, Math.round(c.rect.w * g.picture.w * g.level)),
    h: Math.max(1, Math.round(c.rect.h * g.picture.h * g.level)),
  };
}

/** The cells a rectangle touches, row by row. */
export function cellsIn(g: Grid, r: Rect): Cell[] {
  const c0 = Math.max(0, Math.floor(r.x / g.cell.w + EPS));
  const c1 = Math.min(g.cols - 1, Math.ceil((r.x + r.w) / g.cell.w - EPS) - 1);
  const r0 = Math.max(0, Math.floor(r.y / g.cell.h + EPS));
  const r1 = Math.min(g.rows - 1, Math.ceil((r.y + r.h) / g.cell.h - EPS) - 1);
  const out: Cell[] = [];
  for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) out.push(cell(g, col, row));
  return out;
}

/** A rectangle grown by `reach` of its own side on each side, kept on the picture. */
export function grow(r: Rect, reach: number): Rect {
  const x0 = Math.max(0, r.x - r.w * reach);
  const y0 = Math.max(0, r.y - r.h * reach);
  const x1 = Math.min(1, r.x + r.w * (1 + reach));
  const y1 = Math.min(1, r.y + r.h * (1 + reach));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Where two rectangles overlap, or null. */
export function overlap(a: Rect, b: Rect): Rect | null {
  const x0 = Math.max(a.x, b.x);
  const y0 = Math.max(a.y, b.y);
  const x1 = Math.min(a.x + a.w, b.x + b.w);
  const y1 = Math.min(a.y + a.h, b.y + b.h);
  return x1 - x0 > EPS && y1 - y0 > EPS ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

/** Whether `a` lies wholly inside `b`. */
export function inside(a: Rect, b: Rect): boolean {
  return a.x >= b.x - EPS && a.y >= b.y - EPS && a.x + a.w <= b.x + b.w + EPS && a.y + a.h <= b.y + b.h + EPS;
}

/** Whether one of the pieces covers all of `r`. A part split across two
 *  pieces counts as missing: simpler, and tiles never split that way. */
export function covered(r: Rect, pieces: readonly Rect[]): boolean {
  return pieces.some((p) => inside(r, p));
}

/** The smallest rectangle around all of `rects`, or null if none. */
export function bounds(rects: readonly Rect[]): Rect | null {
  if (!rects.length) return null;
  let x0 = 1;
  let y0 = 1;
  let x1 = 0;
  let y1 = 0;
  for (const r of rects) {
    x0 = Math.min(x0, r.x);
    y0 = Math.min(y0, r.y);
    x1 = Math.max(x1, r.x + r.w);
    y1 = Math.max(y1, r.y + r.h);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/**
 * The part of the view no piece covers yet, as one rectangle: the box
 * around the missing tiles' parts on screen. Null when the view is whole.
 * After a pan, this is all that needs asking for at once.
 */
export function gap(g: Grid, view: Rect, pieces: readonly Rect[]): Rect | null {
  const parts: Rect[] = [];
  for (const c of cellsIn(g, view)) {
    const part = overlap(c.rect, view);
    if (part && !covered(part, pieces)) parts.push(part);
  }
  return bounds(parts);
}

/**
 * The tiles around the view not made yet, in the order to make them: those
 * on screen first, then the rest by distance from the view's middle,
 * nearest first. Distance is in tiles, which are square on screen, so it
 * is the same in every direction.
 */
export function around(g: Grid, view: Rect, pieces: readonly Rect[], reach = REACH): Cell[] {
  const mx = (view.x + view.w / 2) / g.cell.w;
  const my = (view.y + view.h / 2) / g.cell.h;
  return cellsIn(g, grow(view, reach))
    .filter((c) => !covered(c.rect, pieces))
    .map((c) => ({
      c,
      on: overlap(c.rect, view) ? 0 : 1,
      d: Math.hypot(c.col + 0.5 - mx, c.row + 0.5 - my),
    }))
    .sort((a, b) => a.on - b.on || a.d - b.d || a.c.row - b.c.row || a.c.col - b.c.col)
    .map((e) => e.c);
}

/** One piece of background work; it should give up when `signal` aborts. */
export type Job = (signal: AbortSignal) => Promise<void>;

/**
 * Background work, one job at a time, at the lowest priority: the app's
 * own requests never wait on a queue here, and `stop` cancels at once.
 *
 * Jobs are pulled, not listed: `run` takes a function that gives the next
 * job, or null when there is nothing left, and calls it again after each
 * one, so the order always follows what is made by then. A job that fails
 * ends the run (it would likely fail again, and be asked for again).
 *
 * Stopping aborts the job's request, but a server already working on it
 * finishes that one: running one at a time keeps that to one job's work.
 */
export class Background {
  private generation = 0;
  private current: AbortController | null = null;

  /** True while a job is running. */
  get busy(): boolean {
    return this.current !== null;
  }

  /** Stop any run, then pull jobs from `next` until it gives null. */
  run(next: () => Job | null): void {
    this.stop();
    void this.pump(this.generation, next);
  }

  /** Stop the run: abort the job under way and start no other. */
  stop(): void {
    this.generation++;
    this.current?.abort();
    this.current = null;
  }

  private async pump(generation: number, next: () => Job | null): Promise<void> {
    while (generation === this.generation) {
      const job = next();
      if (!job) break;
      const ctl = new AbortController();
      this.current = ctl;
      try {
        await job(ctl.signal);
      } catch (e) {
        // An aborted job is the stop working; anything else ends the run.
        if (!ctl.signal.aborted) {
          console.error(e);
          if (generation === this.generation) this.stop();
        }
      } finally {
        if (this.current === ctl) this.current = null;
      }
    }
  }
}

/**
 * A bounded cache, least recently used dropped first (LRU), with a hook
 * to free what is dropped (an app revokes the tile's blob URL there), so
 * a long session does not keep growing.
 */
export class Cache<T> {
  private items = new Map<string, T>();

  constructor(
    private readonly cap: number,
    private readonly free: (value: T) => void = () => {},
  ) {}

  get size(): number {
    return this.items.size;
  }

  has(key: string): boolean {
    return this.items.has(key);
  }

  /** The value, marked as just used. */
  get(key: string): T | undefined {
    const v = this.items.get(key);
    if (v !== undefined) {
      this.items.delete(key);
      this.items.set(key, v);
    }
    return v;
  }

  /** Add or replace; past the cap, the least recently used go. */
  set(key: string, value: T): void {
    const old = this.items.get(key);
    if (old !== undefined) {
      this.items.delete(key);
      if (old !== value) this.free(old);
    }
    this.items.set(key, value);
    for (const [k, v] of this.items) {
      if (this.items.size <= this.cap) break;
      this.items.delete(k);
      this.free(v);
    }
  }

  /** Everything held, least recently used first. */
  values(): T[] {
    return [...this.items.values()];
  }

  /** Keep only what `keep` accepts; free the rest. */
  filter(keep: (value: T, key: string) => boolean): void {
    for (const [k, v] of this.items) {
      if (!keep(v, k)) {
        this.items.delete(k);
        this.free(v);
      }
    }
  }

  clear(): void {
    this.filter(() => false);
  }
}
