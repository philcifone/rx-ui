import { describe, expect, it } from 'vitest';
import cases from './fixtures/masks.json';
import type { Mask } from './mask';
import { cut, drawBrightness, drawMask, drawStroke, joinStroke, type Box, type Layer } from './maskdraw';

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

  it('a brightness range is read from the picture', () => {
    const at = { x: 0, y: 0, w: 4, h: 1 };
    const light = { w: 4, h: 1, v: [0, 102, 153, 255] };
    expect([...drawBrightness({ low: 0.5, high: 0.7, soft: 0 }, light, at, at).v]).toEqual([0, 0, 1, 0]);
    expect(drawBrightness({ low: 0.5, high: 0.7, soft: 0.2 }, light, at, at).v[1]).toBeCloseTo(0.5, 5);
  });
});
