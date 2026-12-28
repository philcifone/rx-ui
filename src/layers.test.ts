import { describe, expect, it } from 'vitest';
import { backOf, carried, changed, copied, insideOf, itemKey, overPhoto, put, runName, runsOf, stepKey, stepsFrom, thingAt, thingUnder, viewOf, type Inside, type Layers, type StepLike, type Thing } from './layers';
import { noPaper, type Drawing, type Words } from './paper';
import { LEVEL, tiltMatrix } from './tilt';

const photo = { w: 3000, h: 2000 };
const crop = { x: 300, y: 200, w: 1000, h: 1500 };
type Box = Extract<Drawing, { shape: 'rect' | 'ellipse' }>;
const rect: Box = { kind: 'shape', shape: 'rect', center: [0.25, 0.4], size: [0.1, 0.2], fill: '#d79921', line: 0.01, line_color: '#161616' };
const words: Words = { kind: 'text', color: '#ffffff', words: 'Hi', font: 'anton', size: 0.05, at: [0.2, 0.3], width: 0.2 };
type Loop = Extract<Drawing, { shape: 'path' }>;
const loop: Loop = { kind: 'shape', shape: 'path', points: [[0.2, 0.2], [0.3, 0.2, 0.31, 0.25], [0.25, 0.4]], loop: true, fill: '#d79921' };
const glitch: Inside = { id: 'g', name: 'Glitch' };
const blur: Inside = { id: 'b', name: 'Blur' };
const grain: Inside = { id: 'n', name: 'Grain' };
const step = (id: string, t: Thing): Inside => ({ id, name: '', it: t });
const layers = (): Layers => ({ paper: { ...noPaper(), item: [{ kind: 'photo' }, rect] }, steps: [glitch, step('t', words), blur] });

const close = (a: unknown, b: unknown) => {
  const flat = (v: unknown): number[] => (Array.isArray(v) ? v.flatMap(flat) : [v as number]);
  flat(a).forEach((v, i) => expect(v).toBeCloseTo(flat(b)[i], 3));
};

describe('carried', () => {
  it('keeps a thing where it is on the picture through a crop', () => {
    const v = viewOf(photo, tiltMatrix(LEVEL, 3000, 2000), crop, { w: 500, h: 750 });
    const r = carried(rect, v);
    // The middle is at 750, 800 of the photo: 450, 600 of the crop.
    close(r.center, [0.45, 0.4]);
    // 300 x 600 pixels of the photo, of the crop's longer 1500.
    close(r.size, [0.2, 0.4]);
    expect(r.line).toBeCloseTo(0.02);
    expect('angle' in r).toBe(false);
    const t = carried(words, v);
    close([t.at, t.size, t.width], [[0.3, 400 / 1500], 0.1, 0.4]);
  });

  it('comes back the same, tilted or not', () => {
    for (const tilt of [LEVEL, { angle: 7, vertical: 0, horizontal: 0 }, { angle: -3, vertical: 20, horizontal: -15 }]) {
      const v = viewOf(photo, tiltMatrix(tilt, 3000, 2000), crop, { w: 1000, h: 1500 });
      const again = <T extends Thing>(t: T) => carried(carried(t, v), backOf(v)!);
      const [r, t, l] = [again(rect), again(words), again(loop)];
      close([r.center, r.size], [[0.25, 0.4], [0.1, 0.2]]);
      close([t.at, t.size, t.width], [words.at, words.size, words.width]);
      close(l.points, loop.points);
    }
  });

  it('turns a shape with the photo, and leaves words upright', () => {
    const v = viewOf(photo, tiltMatrix({ angle: 10, vertical: 0, horizontal: 0 }, 3000, 2000), { x: 0, y: 0, ...photo }, photo);
    expect((carried(rect, v) as { angle?: number }).angle).toBeCloseTo(10, 1);
    expect(carried(words, v)).not.toHaveProperty('angle');
    // Its gradient too.
    expect(carried({ ...rect, fill_to: '#161616', turn: 175 }, v).turn).toBe(-175);
  });
});

describe('put', () => {
  const v = viewOf(photo, tiltMatrix(LEVEL, 3000, 2000), crop, { w: 1000, h: 1500 });

  it('takes a text out of the photo, and puts it back as it was', () => {
    const was = layers();
    const out = put(was, stepKey('t'), overPhoto(was, false), v, 'x');
    expect(out.key).toBe(itemKey(1));
    expect(out.layers.steps).toEqual([glitch, blur]);
    expect(out.layers.paper.item!.map((i) => i.kind)).toEqual(['photo', 'text', 'shape']);
    const back = put(out.layers, out.key, { inside: true, at: 1 }, v, 't');
    expect(back.key).toBe(stepKey('t'));
    expect(back.layers.steps.map((s) => s.id)).toEqual(['g', 't', 'b']);
    close((thingAt(back.layers, back.key) as Words).at, words.at);
  });

  it('puts a shape into the photo over every step', () => {
    const was = layers();
    const inn = put(was, itemKey(1), overPhoto(was, true), v, 'new');
    expect(inn.layers.steps.map((s) => s.id)).toEqual(['g', 't', 'b', 'new']);
    expect(inn.layers.paper.item).toEqual([{ kind: 'photo' }]);
  });

  it('moves the photo over an item, and never into itself', () => {
    const was = layers();
    expect(put(was, itemKey(0), { inside: false, at: 1 }, v, 'x').layers.paper.item!.map((i) => i.kind)).toEqual(['shape', 'photo']);
    expect(put(was, itemKey(0), { inside: true, at: 1 }, v, 'x').layers).toBe(was);
  });

  it('leaves a thing alone that it cannot place', () => {
    const was = layers();
    expect(put(was, itemKey(1), { inside: true, at: 0 }, null, 'x')).toEqual({ layers: was, key: itemKey(1) });
  });
});

it('changes, copies and takes out a thing in either place', () => {
  const was = layers();
  expect((thingAt(changed(was, stepKey('t'), { ...words, words: 'Ho' }), stepKey('t')) as Words).words).toBe('Ho');
  expect(changed(was, stepKey('t'), null).steps).toEqual([glitch, blur]);
  expect(changed(was, itemKey(1), null).paper.item).toEqual([{ kind: 'photo' }]);
  const two = copied(was, stepKey('t'), 'c');
  expect(two.layers.steps.map((s) => s.id)).toEqual(['g', 't', 'c', 'b']);
  expect(copied(was, itemKey(1), 'c')).toMatchObject({ key: itemKey(2) });
});

it('folds other steps into runs, broken where a row was lifted', () => {
  const steps = [glitch, step('t', words), blur, grain];
  expect(runsOf(steps).map((r) => r.map((s) => s.id))).toEqual([['n', 'b'], ['t'], ['g']]);
  const without = [glitch, blur, grain];
  expect(runsOf(without)).toHaveLength(1);
  expect(runsOf(without, 'g').map((r) => r.map((s) => s.id))).toEqual([['n', 'b'], ['g']]);
  expect(runName([grain])).toBe('Grain');
  expect(runName([grain, blur])).toBe('Grain and Blur');
  expect(runName([grain, blur, glitch])).toBe('Grain and 2 more');
  expect(runName([{ ...grain, off: true }, blur])).toBe('Blur');
  expect(runName([{ ...grain, off: true }])).toBeNull();
});

describe("an app's steps", () => {
  const { kind: _k, ...text } = words;
  const base = { enabled: true, params: {} };
  const own = (): StepLike[] => [
    { ...base, uid: 'g', effect: 'glitch', group: '1' },
    { ...base, uid: 't', effect: 'text', text, params: { opacity: '0.5' } },
    { ...base, uid: 'b', effect: 'blur', enabled: false, group: '2' },
    { ...base, uid: 'n', effect: 'grain', group: '2' },
  ];
  const listed = (steps: StepLike[]) => insideOf(steps, (s) => s.enabled, (s) => s.effect);
  const fresh = (uid: string, effect: string): StepLike => ({ ...base, uid, effect });

  it('come back as they were', () => {
    const steps = own();
    const inside = listed(steps);
    expect(inside[1]).toMatchObject({ id: 't', masked: true, it: { kind: 'text', words: 'Hi' } });
    expect(inside[2]).toEqual({ id: 'b', name: 'blur', off: true });
    expect(stepsFrom(inside, new Map(steps.map((s) => [s.uid, s])), fresh)).toEqual(steps);
  });

  it('a step taken out comes back with what only a step has', () => {
    const steps = own();
    const seen = new Map(steps.map((s) => [s.uid, s]));
    const inside = listed(steps);
    const without = stepsFrom(inside.filter((s) => s.id !== 't'), seen, fresh);
    expect(without.map((s) => s.uid)).toEqual(['g', 'b', 'n']);
    expect(stepsFrom(inside, seen, fresh)[1].params).toEqual({ opacity: '0.5' });
  });

  it('one new among the steps of a group joins it, one moved away leaves', () => {
    const steps = own();
    const seen = new Map(steps.map((s) => [s.uid, s]));
    const [g, t, b, n] = listed(steps);
    const made = stepsFrom([g, b, { id: 'x', name: '', it: rect }, n, t], seen, fresh);
    expect(made[2]).toMatchObject({ uid: 'x', effect: 'shape', group: '2', shape: { shape: 'rect' } });
    expect(made[2].shape).not.toHaveProperty('kind');
    expect(made[4].group).toBeUndefined();
    const grouped = steps.map((s) => (s.uid === 't' ? { ...s, group: '1' } : s));
    const away = stepsFrom([g, b, n, listed(grouped)[1]], new Map(grouped.map((s) => [s.uid, s])), fresh);
    expect(away[3].group).toBeUndefined();
  });
});

// Any order of moves, by chance (the seed makes each run the same): whatever is
// done to the list, nothing is lost, doubled or put in another's place.
describe('however things are moved', () => {
  const chance = (seed: number) => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const v = viewOf(photo, tiltMatrix({ angle: 6, vertical: 10, horizontal: 0 }, 3000, 2000), crop, { w: 1000, h: 1500 });
  const names = (l: Layers) => [...l.steps.flatMap((s) => (s.it ? [s.it] : [])), ...(l.paper.item ?? [])].flatMap((i) => (i.kind === 'text' ? [i.words] : [])).sort();

  it('keeps every one of them, and the other steps in their order', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const next = chance(seed);
      let l: Layers = { paper: { ...noPaper(), item: [{ kind: 'photo' }] }, steps: [glitch, blur, grain] };
      for (let i = 0; i < 5; i++) l.steps.splice(Math.floor(next() * 4), 0, step(`t${i}`, { ...words, words: `T${i}` }));
      const all = names(l);
      for (let n = 0; n < 60; n++) {
        const keys = [...l.steps.filter((s) => s.it).map((s) => stepKey(s.id)), ...l.paper.item!.flatMap((i, k) => (i.kind === 'photo' ? [] : [itemKey(k)]))];
        const key = keys[Math.floor(next() * keys.length)];
        const inside = next() < 0.5;
        // Places are counted without the thing itself.
        const most = (inside ? l.steps.length : l.paper.item!.length) - (inside === key.startsWith(stepKey('')) ? 1 : 0);
        const said = (thingAt(l, key) as Words).words;
        const r = put(l, key, { inside, at: Math.floor(next() * (most + 1)) }, v, `n${seed}-${n}`);
        expect((thingAt(r.layers, r.key) as Words).words).toBe(said);
        l = r.layers;
        expect(names(l)).toEqual(all);
        expect(new Set(l.steps.map((s) => s.id)).size).toBe(l.steps.length);
        expect(l.steps.filter((s) => !s.it)).toEqual([glitch, blur, grain]);
        expect(l.paper.item!.filter((i) => i.kind === 'photo')).toHaveLength(1);
      }
    }
  });
});

describe('what is under a tap', () => {
  const at = { w: 1000, h: 1500 };
  const v = viewOf(photo, tiltMatrix(LEVEL, 3000, 2000), crop, at);
  const box = (center: [number, number], size: [number, number]): Box => ({ ...rect, center, size });
  // In the photo, its middle at (450, 600) of the picture, 300 x 600 large.
  const inPhoto = step('s', rect);
  const l = (items: Thing[], over: boolean): Layers => ({
    paper: { ...noPaper(), item: over ? [{ kind: 'photo' }, ...items] : [...items, { kind: 'photo' }] },
    steps: [glitch, inPhoto],
  });

  it('is the topmost: over the photo, then in it', () => {
    const cover = box([0.45, 0.4], [0.1, 0.1]);
    expect(thingUnder(l([cover], true), v, [450, 600], at, 10)).toBe(itemKey(1));
    expect(thingUnder(l([{ ...cover, off: true }], true), v, [450, 600], at, 10)).toBe(stepKey('s'));
    expect(thingUnder(l([cover], false), v, [450, 600], at, 10)).toBe(stepKey('s'));
    expect(thingUnder(l([cover], true), v, [900, 1400], at, 10)).toBeNull();
  });

  it('is what lies behind the photo only where the photo is not', () => {
    const behind = box([0, 0.9], [0.4, 0.05]);
    expect(thingUnder(l([behind], false), v, [100, 1350], at, 10)).toBeNull();
    expect(thingUnder(l([behind], false), v, [-100, 1350], at, 10)).toBe(itemKey(0));
    expect(thingUnder(l([behind], false), v, [100, 1350], at, 10, true)).toBe(itemKey(0));
  });

  it('is nothing in the photo when its place is not known', () => {
    expect(thingUnder(l([], true), null, [450, 600], at, 10)).toBeNull();
  });
});
