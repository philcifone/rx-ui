import { describe, expect, it } from 'vitest';
import type { Lists } from './lists';
import { shapeKey, type MaskOp, type Stroke } from './mask';
import { drawMask, type Box } from './maskdraw';
import { MaskView, paintMask } from './maskview';

const photo: Box = { x: -40, y: -20, w: 300, h: 200 };
const screen: Box = { x: 0, y: 0, w: 200, h: 150 };
const s1: Stroke = { size: 0.1, hardness: 0.6, points: [0.2, 0.2, 0.5, 0.5, 0.7, 0.4] };
const s2: Stroke = { size: 0.15, hardness: 0.2, points: [0.3, 0.6, 0.6, 0.3, 0.8, 0.8] };
const rub: Stroke = { ...s2, size: 0.05, erase: true };
const brush = (stroke: Stroke[], feather?: number): MaskOp => ({ shape: 'brush', mode: 'add', stroke, ...(feather ? { feather } : {}) });
const rect: MaskOp = { shape: 'rect', mode: 'subtract', center: [0.5, 0.5], size: [0.2, 0.2], opacity: 0.6 };

const viewOf = (ops: MaskOp[], invert = false) => {
  const v = new MaskView();
  v.update(ops, invert);
  v.place(photo, photo, screen);
  return v;
};
const worst = (v: MaskView, ops: MaskOp[], invert = false) => {
  const want = drawMask({ op: ops, invert }, photo, photo, v.area).v;
  return v.mask.v.reduce((m, x, i) => Math.max(m, Math.abs(x - want[i])), 0);
};
const SAME = 1e-5;

describe('a mask kept on the screen', () => {
  it('is the mask, whatever was changed to get there', () => {
    const v = viewOf([brush([s1]), rect]);
    expect(worst(v, [brush([s1]), rect])).toBeLessThan(SAME);
    for (const ops of [
      [brush([s1, s2]), rect],
      [brush([s1, s2, rub]), rect],
      [brush([s1]), rect], // undone
      [brush([s1], 0.02), rect],
      [brush([s1, rub], 0.02), rect],
      [rect, brush([s1, rub], 0.02)],
      [brush([s1, rub], 0.02)],
      [brush([s1, rub], 0.02), { ...rect, opacity: 1, mode: 'intersect' as const }],
      [brush([s1, rub]), { ...rect, grow: 0.02 }],
      [{ ...brush([s1, rub], 0.01), grow: -0.01 }, rect],
      [{ ...brush([s1, rub, s2], 0.01), grow: -0.01 }, rect],
    ]) {
      v.update(ops, false);
      expect(worst(v, ops)).toBeLessThan(SAME);
    }
    v.update([rect], true);
    expect(worst(v, [rect], true)).toBeLessThan(SAME);
  });

  // The point of it all: nothing jumps when the finger lifts.
  const pressed: Stroke = { ...s2, flow: 0.4, pressure: [0.2, 1, 0.5], press: 'both' };
  for (const [name, feather, s, grow] of [
    ['hard', 0, s2],
    ['feathered', 0.02, s2],
    ['erasing', 0.02, rub],
    ['with a wide feather', 0.08, s2],
    ['by a pen', 0, pressed],
    ['on a grown part', 0.01, s2, 0.02],
    ['on a shrunk part', 0, s2, -0.02],
  ] as const) {
    it(`a stroke being painted, ${name}, is the stroke once it is painted`, () => {
      const brush = (stroke: Stroke[], f: number): MaskOp => ({ shape: 'brush', mode: 'add', stroke, ...(f ? { feather: f } : {}), ...(grow ? { grow } : {}) });
      const v = viewOf([brush([s1], feather), rect]);
      for (let n = 1; n <= s.points.length / 2; n++) v.stroke(0, { ...s, points: s.points.slice(0, n * 2) } as Stroke);
      const live = v.mask.v.slice();
      v.update([brush([s1, s], feather), rect], false);
      expect(live.reduce((m, x, i) => Math.max(m, Math.abs(x - v.mask.v[i])), 0)).toBeLessThan(0.002);
      expect(worst(v, [brush([s1, s], feather), rect])).toBeLessThan(0.002);
    });
  }

  it('a refined part is drawn plain until it settles, and again when it changes', () => {
    const fine = (stroke: Stroke[]): MaskOp => ({ ...brush(stroke, 0.02), refine: 0.02 });
    let edges: string | null = null;
    const v = new MaskView(() => ({ edges: (op) => (shapeKey(op) === edges ? { w: 1, h: 1, v: [127.5] } : null) }));
    v.update([fine([s1])], false);
    v.place(photo, photo, screen);
    expect(worst(v, [brush([s1], 0.02)])).toBeLessThan(SAME);
    expect(v.settle()).toBeNull();
    edges = shapeKey(brush([s1]));
    expect(v.settle()).not.toBeNull();
    expect(v.mask.v.every((x) => x === 0.5)).toBe(true);
    // Another refine or feather, the same shape: still settled.
    v.update([{ ...fine([s1]), refine: 0.03, feather: 0.01 }], false);
    expect(v.mask.v.every((x) => x === 0.5)).toBe(true);
    v.update([fine([s1])], false);
    // A stroke dropped halfway puts it back; one more shows where it is, and
    // what it did not touch stays settled.
    v.stroke(0, s2);
    v.endLive();
    expect(v.mask.v.every((x) => x === 0.5)).toBe(true);
    v.update([fine([s1, s2])], false);
    expect(v.mask.v.some((x) => x !== 0.5)).toBe(true);
    expect(v.mask.v[0]).toBe(0.5);
  });

  it('a named mask changes with what is in it', () => {
    const lists: Lists = { masks: [{ name: 'Coat', op: [brush([s1])] }] };
    const use: MaskOp[] = [{ shape: 'mask', mode: 'add', mask: 1 }];
    const v = new MaskView(() => ({ lists }));
    v.update(use, false);
    v.place(photo, photo, screen);
    expect(worst(v, [brush([s1])])).toBeLessThan(SAME);
    lists.masks = [{ name: 'Coat', op: [brush([s1, s2])] }];
    expect(v.update(use, false)).not.toBeNull();
    expect(worst(v, [brush([s1, s2])])).toBeLessThan(SAME);
  });

  it('a stroke dropped halfway leaves nothing', () => {
    const v = viewOf([brush([s1], 0.02), rect]);
    v.stroke(0, s2);
    v.endLive();
    expect(worst(v, [brush([s1], 0.02), rect])).toBeLessThan(SAME);
  });

  it('is shown as a color, in black and white, or as a cutout', () => {
    const m = { x: 0, y: 0, w: 2, h: 1, v: new Float32Array([0, 1]) };
    const look = (l: 'color' | 'bw' | 'cutout') => {
      const out = new Uint8ClampedArray(8);
      paintMask(m, m, l, 'red', out);
      return [...out];
    };
    expect(look('color')).toEqual([204, 36, 29, 0, 204, 36, 29, 128]);
    expect(look('bw')).toEqual([0, 0, 0, 255, 255, 255, 255, 255]);
    expect(look('cutout')).toEqual([138, 138, 138, 255, 138, 138, 138, 0]);
  });
});
