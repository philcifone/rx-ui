import { describe, expect, it } from 'vitest';
import { Cover, SCALE_MAX, SCALE_MIN, addCopy, beside, flipCopy, frameOf, into, moveCopy, moved, niceTurn, outOf, pinched, recentered, removeCopy, sized, tidyCopy, turned } from './collage';
import type { CollageHost } from './collagehost';
import type { CopyOf, Placed } from './lists';
import type { Pt } from './shapes';

const s = { w: 300, h: 200 };
const center: Pt = [0.4, 0.5];
const c: CopyOf = { offset: [0.2, -0.1], scale: 1.5, angle: 30, flip: true };
const near = (a: Pt, b: Pt) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6));

describe('a copy', () => {
  it('goes out and back to the same point', () => {
    near(into(c, center, outOf(c, center, [0.1, 0.9], s), s), [0.1, 0.9]);
    near(outOf({ offset: [0.1, 0] }, center, [0.4, 0.5], s), [150, 100]);
  });

  it('is flipped, then scaled, then turned, as the engine does it', () => {
    // 30 px right of the center: flipped to the left, doubled, a quarter turn
    // clockwise takes left to up.
    near(outOf({ offset: [0, 0], scale: 2, angle: 90, flip: true }, center, [0.5, 0.5], s), [120, 100 - 60]);
  });

  it('is kept short', () => {
    expect(tidyCopy({ offset: [0.1234567, 0], scale: 1.00001, angle: 0.001, flip: false })).toEqual({ offset: [0.12346, 0] });
    expect(tidyCopy({ offset: [0, 0], scale: 99 }).scale).toBe(SCALE_MAX);
  });

  it('catches at quarter turns, and stays within half a turn', () => {
    expect([88, 92, 178, -179, 200, 45, 1].map(niceTurn)).toEqual([90, 90, 180, 180, -160, 45, 0]);
  });

  it('is moved, but its center stays on the photo', () => {
    expect(moved({ offset: [0, 0] }, center, 30, 20, s).offset).toEqual([expect.closeTo(0.1), expect.closeTo(0.1)]);
    expect(moved({ offset: [0, 0] }, center, 9999, -9999, s).offset).toEqual([expect.closeTo(0.6), -0.5]);
  });

  it('is sized by a corner and turned by its handle, about its center', () => {
    expect(sized({ offset: [0, 0] }, [0, 0], [10, 0], [25, 0]).scale).toBe(2.5);
    expect(sized({ offset: [0, 0] }, [0, 0], [10, 0], [0, 0]).scale).toBe(SCALE_MIN);
    expect(turned({ offset: [0, 0] }, [0, 0], [0, -10], [7, -7]).angle).toBeCloseTo(45);
  });

  it('follows two fingers', () => {
    const p = pinched({ offset: [0, 0] }, center, [[0, 0], [10, 0]], [[30, 0], [30, 20]], s);
    expect(p.scale).toBe(2);
    expect(p.angle).toBe(90);
    expect(p.offset).toEqual([expect.closeTo(25 / 300), expect.closeTo(10 / 200)]);
  });

  it('has a turning handle where there is room for it', () => {
    const box = { x: 0.3, y: 0.02, w: 0.2, h: 0.3 };
    const room = { x: 0, y: 0, w: 300, h: 200 };
    expect(frameOf({ offset: [0, 0] }, center, box, s, room).turn[1]).toBeCloseTo(64 + 34);
    expect(frameOf({ offset: [0, 0.4] }, center, box, s, room).turn[1]).toBeCloseTo(84 - 34);
  });

  it('is made beside another, toward the room', () => {
    expect(beside({ offset: [0.1, 0] }, [0.7, 0.5]).offset[0]).toBeCloseTo(0);
    expect(beside({ offset: [0.1, 0] }, [0.2, 0.5]).offset[0]).toBeCloseTo(0.2);
    expect(beside(c, center)).toMatchObject({ scale: 1.5, angle: 30, flip: true });
  });

  it('stays where it lies when its center moves', () => {
    const to: Pt = [0.55, 0.3];
    const r = recentered(c, center, to, s);
    for (const p of [[0, 0], [1, 0.2], [0.4, 0.5]] as Pt[]) near(outOf(r, to, p, s), outOf(c, center, p, s));
  });
});

describe('the pile of copies', () => {
  const host = (scales: [number, number][], activeCopy: number | null) =>
    ({
      collagePieces: [1, 2].map((n) => ({ n, center: [0.2, 0.5], cut: null })),
      pile: scales.map(([piece, scale]) => ({ piece, scale, offset: [0, 0] })),
      activeCopy,
      setPile(pile: Placed[]) {
        (this as { pile: Placed[] }).pile = pile;
      },
    }) as unknown as CollageHost;
  const is = (h: CollageHost) => h.pile.map((c) => [c.piece, c.scale]);

  it('gets another like the one in hand, on top', () => {
    const h = host([[1, 2], [2, 3]], 0);
    addCopy(h);
    expect(is(h)).toEqual([[1, 2], [2, 3], [1, 2]]);
    expect(h.activeCopy).toBe(2);
    addCopy(host([[1, 2]], null));
  });

  it('is put in another order, across pieces, the one moved in hand', () => {
    const h = host([[1, 2], [1, 3], [2, 4]], 1);
    moveCopy(h, 0, 2);
    expect(is(h)).toEqual([[1, 3], [2, 4], [1, 2]]);
    expect(h.activeCopy).toBe(2);
    moveCopy(h, 1, 9);
    expect(is(h)).toEqual([[1, 3], [2, 4], [1, 2]]);
  });

  it('flips the one in hand', () => {
    const h = host([[1, 2], [2, 3]], 1);
    flipCopy(h);
    expect(h.pile.map((c) => !!c.flip)).toEqual([false, true]);
    expect(is(h)).toEqual([[1, 2], [2, 3]]);
  });

  it('loses the one in hand, and takes the next', () => {
    const h = host([[1, 2], [2, 3]], 1);
    removeCopy(h);
    expect(is(h)).toEqual([[1, 2]]);
    expect(h.activeCopy).toBe(0);
    removeCopy(h);
    expect(h.activeCopy).toBe(null);
    removeCopy(h);
    expect(is(h)).toEqual([]);
  });
});

describe('what a piece covers', () => {
  // A 4 x 4 square in the middle of 8 x 8, on the photo's left half.
  const alpha = new Uint8Array(64);
  for (let y = 2; y < 6; y++) alpha.fill(255, y * 8 + 2, y * 8 + 6);
  const cover = new Cover(alpha, 8, 8, { x: 0, y: 0, w: 0.5, h: 1 });

  it('tells on from beside, with some slack', () => {
    expect(cover.covers([0.25, 0.5], 0, s)).toBe(true);
    expect(cover.covers([0.05, 0.5], 0, s)).toBe(false);
    expect(cover.covers([0.1, 0.5], 12, s)).toBe(true);
    expect(cover.covers([0.9, 0.5], 12, s)).toBe(false);
  });

  it('is not taken by its specks, but by parts of like size', () => {
    // A 20 by 20 block, a speck, and a block half its size.
    const px = new Uint8Array(100 * 40);
    const fill = (x: number, y: number, w: number, h: number) => {
      for (let j = y; j < y + h; j++) px.fill(255, j * 100 + x, j * 100 + x + w);
    };
    fill(5, 5, 20, 20);
    fill(50, 10, 2, 2);
    fill(80, 5, 10, 20);
    const cut = new Cover(px, 100, 40, { x: 0, y: 0, w: 1, h: 1 });
    expect(cut.covers([0.15, 0.4], 0, s)).toBe(true);
    expect(cut.covers([0.51, 0.28], 14, s)).toBe(false);
    expect(cut.covers([0.85, 0.4], 0, s)).toBe(true);
    // It is still there to see.
    expect(cut.outline.match(/M/g)).toHaveLength(3);
  });

  it('has one closed outline round it', () => {
    const d = cover.outline;
    expect(d.match(/M/g)).toHaveLength(1);
    const xy = d.slice(1, -1).split('L').map((p) => p.split(' ').map(Number));
    for (const i of [0, 1]) {
      expect(Math.min(...xy.map((p) => p[i]))).toBeCloseTo(0.25);
      expect(Math.max(...xy.map((p) => p[i]))).toBeCloseTo(0.75);
    }
  });
});
