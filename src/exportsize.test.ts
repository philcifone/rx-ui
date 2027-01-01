import { describe, expect, it } from 'vitest';
import { FULL, kept, made, printOf, type Choice } from './exportsize';
import type { Paper } from './paper';

const photo = { w: 6000, h: 4000 };
const pick = (c: Partial<Choice>) => ({ ...FULL, ...c });

describe('the size of an export', () => {
  it('is the file as it is, unless asked', () => {
    expect(printOf(FULL, photo)).toBeUndefined();
    expect(made(undefined, photo).px).toEqual(photo);
  });

  it('fits inside the paper, either way round, nothing cropped', () => {
    const p = printOf(pick({ id: '5x7' }), photo)!;
    expect(p).toEqual({ inches: 7, dpi: 300 });
    expect(made(p, photo).px).toEqual({ w: 2100, h: 1400 });
    expect(made(printOf(pick({ id: '5x7' }), { w: 4000, h: 6000 }), { w: 4000, h: 6000 }).px).toEqual({ w: 1400, h: 2100 });
    // A square is held by the short side.
    expect(printOf(pick({ id: '8x10', dpi: 600 }), { w: 5000, h: 5000 })).toEqual({ inches: 8, dpi: 600 });
  });

  it('is exact for the web, and no size for a photo that is small enough', () => {
    expect(made(printOf(pick({ id: 'web' }), photo), photo).px).toEqual({ w: 2048, h: 1365 });
    expect(printOf(pick({ id: 'web' }), { w: 1600, h: 1000 })).toBeUndefined();
  });

  it('says how many dots a large print really has', () => {
    const small = { w: 1500, h: 1000 };
    const m = made(printOf(pick({ id: '8x10', dpi: 600 }), small), small);
    expect([m.px, m.dpi]).toEqual([small, 150]);
  });

  it('takes the canvas along, whatever size that was set to', () => {
    const paper: Paper = { border: [0.1, 0.1, 0.1, 0.1], color: '#ffffff', inches: 20 };
    // 7200 x 5200 with its border: a little squarer than 5x7, so the 5 holds it.
    expect(made(printOf(pick({ id: '5x7' }), photo, paper), photo, paper).px).toEqual({ w: 2077, h: 1500 });
  });

  it('fits in the pixels asked for, a side left free or both given', () => {
    const at = (w: number | null, h: number | null, of = photo) => made(printOf(pick({ id: 'pixels', box: [w, h] }), of), of).px;
    expect(at(1500, null)).toEqual({ w: 1500, h: 1000 });
    expect(at(null, 1000)).toEqual({ w: 1500, h: 1000 });
    expect(at(1920, 1080)).toEqual({ w: 1620, h: 1080 });
    // The height asked for is the height made, whatever the photo's shape.
    expect(at(null, 1000, { w: 5999, h: 4000 }).h).toBe(1000);
    expect(at(1000, null, { w: 4000, h: 5999 }).w).toBe(1000);
    // Never larger, and nothing asked is the file as it is.
    expect(printOf(pick({ id: 'pixels', box: [9000, null] }), photo)).toBeUndefined();
    expect(printOf(pick({ id: 'pixels' }), photo)).toBeUndefined();
  });

  it('is a part of the full size', () => {
    expect(made(printOf(pick({ id: 'percent', percent: 50 }), photo), photo).px).toEqual({ w: 3000, h: 2000 });
    expect(printOf(pick({ id: 'percent', percent: 100 }), photo)).toBeUndefined();
  });

  it('knows paper in centimeters', () => {
    const m = made(printOf(pick({ id: 'a4' }), photo), photo);
    expect(m.px).toEqual({ w: 3508, h: 2339 });
    expect(m.inches!.w * 2.54).toBeCloseTo(29.7, 2);
  });

  it('remembers your numbers, not the size, and nothing broken', () => {
    expect(kept({ id: 'pixels', box: [1600, null], percent: 25, dpi: 240, sides: [12, 12] })).toEqual({ id: 'full', box: [1600, null], percent: 25, dpi: 240, sides: [12, 12] });
    expect(kept({ box: ['x', -4], percent: 900, dpi: null, sides: 3 })).toEqual(FULL);
    expect(kept(null)).toEqual(FULL);
  });
});
