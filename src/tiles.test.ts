import { describe, expect, it } from 'vitest';
import {
  around,
  Background,
  bounds,
  Cache,
  cellsIn,
  covered,
  gap,
  grid,
  grow,
  levelKey,
  pixels,
  type Rect,
} from './tiles';

// A 6000 x 4000 photo (24 MP) at 100%: 512-pixel tiles, 12 by 8, the last
// column and row narrower.
const PHOTO = { w: 6000, h: 4000 };
const g = grid(PHOTO, 1);

describe('grid', () => {
  it('cuts the picture into square tiles at the level', () => {
    expect(g.cols).toBe(12);
    expect(g.rows).toBe(8);
    expect(g.cell.w * PHOTO.w).toBeCloseTo(512);
    expect(g.cell.h * PHOTO.h).toBeCloseTo(512);
  });

  it('shares one level from 100% up', () => {
    expect(grid(PHOTO, 2).key).toBe(g.key);
    expect(levelKey(1.5)).toBe(levelKey(1));
    expect(grid(PHOTO, 0.5).key).not.toBe(g.key);
  });

  it('covers more of the picture per tile below 100%', () => {
    const half = grid(PHOTO, 0.5);
    expect(half.cols).toBe(6);
    expect(half.rows).toBe(4);
  });

  it('clips the last tiles to the picture and sizes them in screen pixels', () => {
    const [last] = cellsIn(g, { x: 0.99, y: 0.99, w: 0.01, h: 0.01 });
    expect(last.col).toBe(11);
    expect(last.row).toBe(7);
    expect(last.rect.x + last.rect.w).toBeCloseTo(1);
    expect(pixels(g, last)).toEqual({ w: 6000 - 11 * 512, h: 4000 - 7 * 512 });
    expect(pixels(grid(PHOTO, 0.5), cellsIn(grid(PHOTO, 0.5), { x: 0, y: 0, w: 0.01, h: 0.01 })[0])).toEqual({
      w: 512,
      h: 512,
    });
  });
});

describe('cells', () => {
  it('lists the tiles a rectangle touches, and no more at an edge', () => {
    const exact: Rect = { x: 0, y: 0, w: (2 * 512) / PHOTO.w, h: 512 / PHOTO.h };
    expect(cellsIn(g, exact).map((c) => c.key)).toEqual([`${g.key}:0,0`, `${g.key}:1,0`]);
  });

  it('grows a rectangle and keeps it on the picture', () => {
    const close = (a: Rect, b: Rect) => (['x', 'y', 'w', 'h'] as const).forEach((k) => expect(a[k]).toBeCloseTo(b[k]));
    close(grow({ x: 0.4, y: 0.4, w: 0.2, h: 0.2 }, 0.5), { x: 0.3, y: 0.3, w: 0.4, h: 0.4 });
    close(grow({ x: 0, y: 0, w: 0.2, h: 0.2 }, 0.5), { x: 0, y: 0, w: 0.3, h: 0.3 });
  });

  it('counts a part as covered only by one piece holding all of it', () => {
    const r = { x: 0.1, y: 0.1, w: 0.2, h: 0.2 };
    expect(covered(r, [{ x: 0, y: 0, w: 0.5, h: 0.5 }])).toBe(true);
    expect(covered(r, [{ x: 0, y: 0, w: 0.2, h: 1 }, { x: 0.2, y: 0, w: 0.5, h: 1 }])).toBe(false);
    expect(bounds([])).toBeNull();
  });
});

// A phone's view at 100%: about 1200 x 2500 photo pixels, in the middle.
const VIEW: Rect = { x: 0.4, y: 0.2, w: 1200 / 6000, h: 2500 / 4000 };

describe('gap', () => {
  it('is the whole view with nothing made', () => {
    const r = gap(g, VIEW, [])!;
    expect(r.x).toBeCloseTo(VIEW.x);
    expect(r.w).toBeCloseTo(VIEW.w);
  });

  it('is nothing when the view is covered', () => {
    expect(gap(g, VIEW, [VIEW])).toBeNull();
  });

  it('after a pan right, is only the newly shown strip', () => {
    const panned = { ...VIEW, x: VIEW.x + 0.1 };
    const r = gap(g, panned, [VIEW])!;
    // The tiles crossing the old edge are missing in part: the gap starts
    // at the first tile edge left of it, not at the panned view's left.
    expect(r.x).toBeGreaterThan(panned.x);
    expect(r.x + r.w).toBeCloseTo(panned.x + panned.w);
  });
});

describe('around', () => {
  it('lists on-screen tiles first, then the rest nearest first', () => {
    const cells = around(g, VIEW, []);
    const onScreen = cellsIn(g, VIEW).length;
    const inView = (r: Rect) => r.x < VIEW.x + VIEW.w && r.x + r.w > VIEW.x && r.y < VIEW.y + VIEW.h && r.y + r.h > VIEW.y;
    expect(cells.slice(0, onScreen).every((c) => inView(c.rect))).toBe(true);
    expect(cells.slice(onScreen).some((c) => inView(c.rect))).toBe(false);
    // Distance from the middle never shrinks along the off-screen tiles.
    const mx = (VIEW.x + VIEW.w / 2) / g.cell.w;
    const my = (VIEW.y + VIEW.h / 2) / g.cell.h;
    const d = cells.slice(onScreen).map((c) => Math.hypot(c.col + 0.5 - mx, c.row + 0.5 - my));
    expect(d).toEqual([...d].sort((a, b) => a - b));
  });

  it('reaches half a view each side, and skips tiles made', () => {
    const all = around(g, VIEW, []);
    expect(all.every((c) => c.rect.x < VIEW.x + VIEW.w * 1.5 && c.rect.x + c.rect.w > VIEW.x - VIEW.w * 0.5)).toBe(true);
    const made = all.slice(0, 3).map((c) => c.rect);
    expect(around(g, VIEW, made)).toHaveLength(all.length - 3);
  });

  it('is empty with the whole picture made', () => {
    expect(around(g, VIEW, [{ x: 0, y: 0, w: 1, h: 1 }])).toEqual([]);
  });
});

describe('Background', () => {
  it('pulls jobs one at a time until none is left', async () => {
    const bg = new Background();
    let left = 3;
    let at = 0;
    let most = 0;
    const done = new Promise<void>((resolve) =>
      bg.run(() => {
        if (!left) {
          resolve();
          return null;
        }
        left--;
        return async () => {
          at++;
          most = Math.max(most, at);
          await Promise.resolve();
          at--;
        };
      }),
    );
    await done;
    expect(left).toBe(0);
    expect(most).toBe(1);
    expect(bg.busy).toBe(false);
  });

  it('stop aborts the job under way and starts no other', async () => {
    const bg = new Background();
    let started = 0;
    let aborted = false;
    bg.run(
      () => (signal) =>
        new Promise<void>((_, reject) => {
          started++;
          signal.addEventListener('abort', () => {
            aborted = true;
            reject(new Error('aborted'));
          });
        }),
    );
    expect(bg.busy).toBe(true);
    bg.stop();
    await new Promise((r) => setTimeout(r, 0));
    expect(aborted).toBe(true);
    expect(started).toBe(1);
    expect(bg.busy).toBe(false);
  });

  it('a new run replaces the old one', async () => {
    const bg = new Background();
    const seen: string[] = [];
    bg.run(() => (signal) => new Promise<void>((_, reject) => signal.addEventListener('abort', () => reject(new Error('x')))));
    let once = true;
    await new Promise<void>((resolve) =>
      bg.run(() => {
        if (!once) {
          resolve();
          return null;
        }
        once = false;
        return async () => void seen.push('new');
      }),
    );
    expect(seen).toEqual(['new']);
  });

  it('a failing job ends the run', async () => {
    const bg = new Background();
    let calls = 0;
    const errors = console.error;
    console.error = () => {};
    bg.run(() => {
      calls++;
      return async () => {
        throw new Error('server down');
      };
    });
    await new Promise((r) => setTimeout(r, 0));
    console.error = errors;
    expect(calls).toBe(1);
    expect(bg.busy).toBe(false);
  });
});

describe('Cache', () => {
  it('drops the least recently used past its cap, and frees them', () => {
    const freed: string[] = [];
    const c = new Cache<string>(2, (v) => freed.push(v));
    c.set('a', 'A');
    c.set('b', 'B');
    c.get('a'); // a is now the most recent
    c.set('c', 'C');
    expect(freed).toEqual(['B']);
    expect(c.values()).toEqual(['A', 'C']);
  });

  it('frees what a filter or a replace drops', () => {
    const freed: string[] = [];
    const c = new Cache<string>(8, (v) => freed.push(v));
    c.set('a', 'A');
    c.set('a', 'A2');
    c.set('b', 'B');
    c.filter((v) => v === 'B');
    expect(freed).toEqual(['A', 'A2']);
    c.clear();
    expect(c.size).toBe(0);
  });
});
