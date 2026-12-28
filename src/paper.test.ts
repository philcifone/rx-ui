import { describe, expect, it } from 'vitest';
import { borderInches, boxOf, drawnShape, fileSize, hits, inchesOf, itemName, locked, moved, noPaper, onPaper, opened, paperShares, perInch, photoInches, placed, printDpi, pulled, resized, samePaper, shaped, tidied, withBorder, withPhoto, type Paper, type Words } from './paper';

const photo = { w: 9000, h: 6000 };
const with_ = (p: Partial<Paper>): Paper => ({ ...noPaper(), ...p });

describe('the file', () => {
  it('has the size the engine says', () => {
    // From glitchrx-core's own tests (paper.rs).
    const border: Paper['border'] = [0.1, 0.1, 0.1, 0.25];
    expect(fileSize(with_({ border }), { w: 200, h: 100 })).toEqual({ w: 240, h: 170 });
    expect(fileSize(with_({ border, inches: 1, dpi: 120 }), { w: 400, h: 200 })).toEqual({ w: 120, h: 85 });
    expect(fileSize(with_({ border, inches: 6, dpi: 300 }), { w: 200, h: 100 })).toEqual({ w: 240, h: 170 });
    expect(printDpi(with_({ border, inches: 6, dpi: 300 }), { w: 200, h: 100 })).toBe(40);
    expect(fileSize(undefined, photo)).toEqual(photo);
  });

  it('is a 4 x 6 to the pixel, from any photo', () => {
    for (const p of [photo, { w: 6000, h: 9000 }, { w: 2999, h: 2001 }, { w: 4000, h: 4000 }]) {
      const [w, h] = p.h > p.w ? [4, 6] : [6, 4];
      for (const border of [0, 0.05]) {
        const paper = onPaper(with_({ border: [border, border, border, border] }), p, w, h);
        expect(fileSize(paper, p)).toEqual({ w: w * 300, h: h * 300 });
        const s = inchesOf(paper, p);
        expect([s.w, s.h]).toEqual([expect.closeTo(w, 3), expect.closeTo(h, 3)]);
      }
    }
  });
});

describe('the size', () => {
  it('locks and unlocks without changing', () => {
    const p = with_({ border: [0.1, 0.1, 0.1, 0.1] });
    const s = inchesOf(p, photo);
    expect(s.w).toBeCloseTo(36);
    const on = locked(p, photo, true);
    expect(inchesOf(on, photo).w).toBeCloseTo(36);
    // Locked, the dpi changes the pixels and not the inches.
    const fewer = { ...on, dpi: 100 };
    expect(inchesOf(fewer, photo).w).toBeCloseTo(36);
    expect(fileSize(fewer, photo).w).toBe(3600);
    // Unlocked, the inches and not the pixels.
    const open = { ...locked(fewer, photo, false), dpi: 600 };
    expect(fileSize(open, photo).w).toBe(10800);
    expect(inchesOf(open, photo).w).toBeCloseTo(18);
  });

  it('is pulled by its sides, and stops at the photo', () => {
    const p = pulled(noPaper(), photo, ['l', 'b'], -0.1, 0.2, 0.01);
    expect(p.border).toEqual([0.1, 0, 0, 0.2]);
    expect(pulled(p, photo, ['l'], 0.095, 0, 0.01).border).toEqual([0, 0, 0, 0.2]);
    // Locked, what is added is added in inches.
    const on = pulled(locked(noPaper(), photo, true), photo, ['r'], 0.1, 0, 0.01);
    expect(on.inches).toBeCloseTo(33);
  });

  it('takes a shape, the photo\u2019s way round', () => {
    const p = with_({ border: [0.05, 0.05, 0.2, 0.3] });
    expect(shaped(p, photo, 'even').border).toEqual([0.05, 0.05, 0.05, 0.05]);
    const sq = paperShares(shaped(p, photo, [1, 1]).border, photo);
    expect(sq.w * photo.w).toBeCloseTo(sq.h * photo.h, 0);
    const up = { w: 6000, h: 9000 };
    const tall = paperShares(shaped(p, up, [5, 4]).border, up);
    expect((tall.h * up.h) / (tall.w * up.w)).toBeCloseTo(1.25, 3);
  });

  it('keeps the paper\u2019s inches as the photo is moved and pinched on it', () => {
    const p = with_({ border: [0.1, 0.1, 0.1, 0.1] });
    const was = inchesOf(p, photo);
    for (const from of [p, locked(p, photo, true)]) {
      const { paper } = placed(from, photo, 0.5, 0.1, 0);
      const now = inchesOf(paper, photo);
      expect([now.w, now.h]).toEqual([expect.closeTo(was.w, 1), expect.closeTo(was.h, 1)]);
      expect(perInch(paper, photo)).toBeCloseTo(600, 0);
      expect(paper.border[0]).toBeGreaterThan(paper.border[2]);
    }
    // No larger than the paper, and in the middle when nearly there.
    const { paper, mid } = placed(p, photo, 5, 0.005, 0);
    expect(Math.min(...paper.border)).toBeCloseTo(0);
    expect(mid).toEqual({ x: true, y: true });
  });
});

describe('the image and its border', () => {
  const at = (p: Paper) => ({ image: photoInches(p, photo).w, border: borderInches(p, photo), canvas: inchesOf(p, photo) });

  it('are typed one at a time, and the canvas follows', () => {
    const six = withPhoto(with_({}), photo, 'w', 6);
    expect(at(six)).toEqual({ image: 6, border: 0, canvas: { w: 6, h: 4 } });
    const framed = withBorder(six, photo, 0.5);
    expect(at(framed).canvas.w).toBeCloseTo(7);
    expect(at(framed).canvas.h).toBeCloseTo(5);
    // Another image size: half an inch all round is still half an inch.
    const nine = withPhoto(framed, photo, 'h', 6);
    expect(at(nine).image).toBeCloseTo(9, 3);
    expect(at(nine).border).toBeCloseTo(0.5, 3);
    expect(at(nine).canvas.h).toBeCloseTo(7, 3);
  });

  it('keeps the image as it is with the pixels held', () => {
    const p = withBorder(with_({}), photo, 1);
    expect(p.inches).toBeUndefined();
    expect(at(p).image).toBe(30);
    expect(at(p).border).toBeCloseTo(1);
  });

  it('has no one width when the sides differ', () => {
    expect(borderInches(with_({ border: [0.1, 0.1, 0.1, 0.2] }), photo)).toBeNull();
  });
});

describe('what is saved', () => {
  it('is nothing for an empty canvas', () => {
    expect(tidied(noPaper())).toBeUndefined();
    expect(tidied(opened(undefined))).toBeUndefined();
    expect(tidied(with_({ inches: 6 }))).toEqual({ border: [0, 0, 0, 0], color: '#ffffff', dpi: 300, inches: 6 });
    const { dpi: _d, item: _i, ...saved } = with_({ border: [0.1, 0, 0, 0] });
    expect(samePaper(saved, opened(saved))).toBe(true);
    expect(samePaper(undefined, noPaper())).toBe(true);
    expect(samePaper(undefined, opened(saved))).toBe(false);
  });
});

describe('items', () => {
  const s = { w: 1000, h: 500 };
  const text: Words = { kind: 'text', words: '# Slow *water*\nmore', font: 'anton', size: 0.05, at: [0.1, 0.2], width: 0.4, color: '#ffffff' };

  it('move and grow where they are, off the photo too', () => {
    expect(boxOf(text, s, 2)).toEqual({ x: 100, y: 100, w: 400, h: 100 });
    expect(moved(text, -300, 50, s).at).toEqual([-0.2, 0.3]);
    expect(resized(text, 100, 0, s).width).toBeCloseTo(0.5);
    for (const kind of ['rect', 'ellipse'] as const) {
      const it = drawnShape(kind, [[-100, 100], [300, 200]], s)!;
      expect(boxOf(it, s)).toEqual({ x: -100, y: 100, w: 400, h: 100 });
      const b = boxOf(resized(it, 100, 50, s), s);
      expect([b.x, b.y, b.w, b.h].map(Math.round)).toEqual([-100, 100, 500, 150]);
    }
    expect(drawnShape('rect', [[5, 5], [5, 5]], s)).toBeNull();
  });

  it('are hit where they show', () => {
    const it = drawnShape('rect', [[100, 100], [400, 300]], s)!;
    expect(hits(it, [250, 200], s, 20)).toBe(true);
    const { fill: _f, ...hollow } = it;
    expect(hits(hollow, [250, 200], s, 20)).toBe(false);
    expect(hits(hollow, [105, 200], s, 20)).toBe(true);
  });

  it('are named by what they say', () => {
    expect(itemName(text)).toBe('Slow water');
    expect(itemName({ ...text, words: '\n- ' })).toBe('Text');
    // Short ones whole, long ones by two words, or by as much of them as fits.
    expect(itemName({ ...text, words: 'A day at the sea' })).toBe('A day at the sea');
    expect(itemName({ ...text, words: '# Happy birthday to all of you' })).toBe('Happy birthday...');
    expect(itemName({ ...text, words: 'Donaudampfschifffahrtsgesellschaft' })).toBe('Donaudampfschifffa...');
    expect(itemName({ kind: 'photo' })).toBe('Photo');
  });
});

it('drops a text left empty, and then says nothing', () => {
  const empty = { kind: 'text' as const, color: '#161616', words: ' \n', font: 'anton', size: 0.1, at: [0, 0] as [number, number], width: 1 };
  expect(tidied({ ...noPaper(), item: [{ kind: 'photo' }, empty] })).toBeUndefined();
  expect(tidied({ ...noPaper(), item: [{ kind: 'photo' }, { ...empty, words: 'A' }] })?.item).toHaveLength(2);
});
