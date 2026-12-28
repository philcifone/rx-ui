import { describe, expect, it } from 'vitest';
import { FULL, made, printOf, type Choice } from './exportsize';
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
});
