import { describe, expect, it } from 'vitest';
import cases from './fixtures/masks.json';
import parts from './fixtures/parts.json';
import type { Lists } from './lists';
import { letters, type Drawn, type Text } from './letters';
import type { Mask } from './mask';
import { Picture } from './maskcolor';
import { cut, drawMask, drawStroke, joinStroke, type Box, type Layer } from './maskdraw';

/** Half a level of 255: nothing the eye, or a rendered picture, can show. */
const LEVEL = 0.5 / 255;

const worst = (a: ArrayLike<number>, b: ArrayLike<number>) => Array.from(a).reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);

describe('masks drawn in the browser are the engine\'s', () => {
  for (const c of cases) {
    const all: Box = { x: 0, y: 0, w: c.w, h: c.h };
    const mask = c.mask as unknown as Mask;
    it(c.name, () => {
      expect(worst(drawMask(mask, all, all, all).v, c.values)).toBeLessThan(LEVEL);
    });

    it(`${c.name}: a part of it is the same as the whole there`, () => {
      const want = drawMask(mask, all, all, all);
      for (const area of [{ x: 0, y: 0, w: 9, h: 7 }, { x: 11, y: 8, w: 17, h: 13 }, { x: c.w - 8, y: c.h - 5, w: 8, h: 5 }]) {
        expect(worst(drawMask(mask, all, all, area).v, cut(want, area).v)).toBeLessThan(1e-6);
      }
    });
  }

  it('a photo moved on the screen moves its mask, and nothing lies past its edge', () => {
    const c = cases[0];
    const mask = c.mask as unknown as Mask;
    const photo = { x: 5, y: 3, w: c.w, h: c.h };
    const m = drawMask(mask, photo, photo, { x: 0, y: 0, w: c.w + 10, h: c.h + 6 });
    expect(worst(cut(m, photo).v, c.values)).toBeLessThan(LEVEL);
  });

  it('a stroke drawn as it grows is the stroke drawn at once', () => {
    const photo = { x: 0, y: 0, w: 60, h: 40 };
    const s = { size: 0.2, hardness: 0.4, points: [0.1, 0.1, 0.4, 0.5, 0.7, 0.2, 0.9, 0.9] };
    const layer = (): Layer => ({ ...photo, v: new Float32Array(2400) });
    const [once, grown] = [layer(), layer()];
    drawStroke(once, s, photo);
    for (let n = 1; n <= 4; n++) drawStroke(grown, { ...s, points: s.points.slice(0, n * 2) }, photo, Math.max(0, n - 2));
    // The first dab is inside the first segment, so it adds nothing.
    expect(worst(once.v, grown.v)).toBe(0);
    const brush = layer();
    joinStroke(brush, once, false);
    joinStroke(brush, once, true);
    expect(Math.max(...brush.v)).toBeLessThanOrEqual(0.26);
  });

  it('a wide feather, drawn small, is the same to the eye', () => {
    const photo = { x: 0, y: 0, w: 600, h: 400 };
    const op = { shape: 'rect', mode: 'add', center: [0.5, 0.5], size: [0.4, 0.3], feather: 0.06 } as const;
    const m = drawMask({ op: [{ ...op, center: [0.5, 0.5], size: [0.4, 0.3] }] }, photo, photo, photo);
    const mid = (x: number) => m.v[200 * 600 + x];
    // Half at the edge, full well inside, nothing well outside.
    expect(mid(180)).toBeCloseTo(0.5, 1);
    expect(mid(300)).toBeGreaterThan(0.97);
    expect(mid(20)).toBeLessThan(0.01);
  });

  it('a part that reads the photo is empty until that is there', () => {
    const at = { x: 0, y: 0, w: 4, h: 1 };
    const gray = [0, 102, 153, 255].flatMap((v) => [v, v, v, 255]);
    const reads = { picture: () => new Picture(4, 1, gray) };
    const op = { shape: 'brightness', mode: 'add', low: 0.5, high: 0.7, soft: 0 } as const;
    expect([...drawMask({ op: [op] }, at, at, at, reads).v]).toEqual([0, 0, 1, 0]);
    expect(drawMask({ op: [{ ...op, soft: 0.2 }] }, at, at, at, reads).v[1]).toBeCloseTo(0.5, 5);
    expect([...drawMask({ op: [op] }, at, at, at).v]).toEqual([0, 0, 0, 0]);
  });

  it('an edge moved far, drawn smaller, ends up where it should', () => {
    const photo = { x: 0, y: 0, w: 1200, h: 800 };
    const m = drawMask({ op: [{ shape: 'rect', mode: 'add', center: [0.5, 0.5], size: [0.4, 0.3], grow: 0.05 }] }, photo, photo, photo);
    const row = m.v.subarray(400 * 1200, 401 * 1200);
    // The left side, at 360, moved 60 pixels out.
    expect(row[290]).toBe(0);
    expect(row[300]).toBeGreaterThan(0.1);
    expect(row[300]).toBeLessThan(0.9);
    expect(row[310]).toBe(1);
  });

  it('masks that use each other end', () => {
    const lists = { masks: [{ name: 'A', op: [{ shape: 'mask', mode: 'add', mask: 1 }] }] } as Lists;
    const at = { x: 0, y: 0, w: 4, h: 1 };
    expect([...drawMask({ op: [{ shape: 'mask', mode: 'add', mask: 1 }] }, at, at, at, { lists }).v]).toEqual([0, 0, 0, 0]);
  });
});

describe('parts that read the photo, or the setlist\'s lists, are the engine\'s', () => {
  const all: Box = { x: 0, y: 0, w: parts.w, h: parts.h };
  const picture = new Picture(parts.w, parts.h, parts.rgb.flatMap((v, i) => (i % 3 === 2 ? [v, 255] : [v])));
  for (const c of parts.cases) {
    const mask = c.mask as unknown as Mask;
    const reads = { lists: { masks: c.masks, pieces: c.pieces } as unknown as Lists, picture: () => picture };
    it(c.name, async () => {
      if ('letters' in c) {
        letters.from({ fonts: async () => [], draw: async () => [c.letters as Drawn] });
        letters.of(mask.op![0] as unknown as Text);
        await new Promise((r) => setTimeout(r));
      }
      expect(worst(drawMask(mask, all, all, all, reads).v, c.values)).toBeLessThan(LEVEL);
    });
    it(`${c.name}: a part of it is the same as the whole there`, () => {
      const want = drawMask(mask, all, all, all, reads);
      for (const area of [{ x: 0, y: 0, w: 9, h: 7 }, { x: 11, y: 8, w: 17, h: 13 }]) {
        expect(worst(drawMask(mask, all, all, area, reads).v, cut(want, area).v)).toBeLessThan(1e-5);
      }
    });
  }
});
