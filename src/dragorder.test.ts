import { describe, expect, it } from 'vitest';
import { append, arrange, next, under, type Block, type Held, type Ordered } from './dragorder';

const LOCKED = 'set';
/** a, b, c are loose; `a:w` is in group w. */
const list = (s: string): Ordered[] => s.split(' ').map((t) => { const [uid, group] = t.split(':'); return group ? { uid, group } : { uid }; });
const text = (l: Ordered[]) => l.map((s) => (s.group ? `${s.uid}:${s.group}` : s.uid)).join(' ');

/** The list as the page lays it out: rows of 48, a header of 44, gaps of 8 and 6. */
function layout(steps: Ordered[]): Block[] {
  const out: Block[] = [];
  let y = 0;
  for (let i = 0; i < steps.length; ) {
    const g = steps[i].group;
    if (!g) {
      out.push({ kind: 'step', id: steps[i++].uid, top: y, bottom: y + 48 });
      y += 56;
      continue;
    }
    const b: Block = { kind: 'group', id: g, locked: g === LOCKED, top: y, head: { top: y + 2, bottom: y + 46 }, bottom: 0, steps: [] };
    y += 46;
    for (; steps[i]?.group === g; i++, y += 54) b.steps.push({ id: steps[i].uid, top: y, bottom: y + 48 });
    b.bottom = y;
    y += 8;
    out.push(b);
  }
  return out;
}
const box = (steps: Ordered[], h: Held) => {
  for (const b of layout(steps)) {
    if (b.kind === h.kind && b.id === h.id) return b;
    if (b.kind === 'group' && h.kind === 'step') { const s = b.steps.find((x) => x.id === h.id); if (s) return s; }
  }
  throw new Error('gone');
};

/** Drag by hand: the row's top goes to `y`, a pixel at a time. */
function drag(steps: Ordered[], h: Held, ys: number[]) {
  const from = box(steps, h);
  const tall = from.bottom - from.top;
  let y = from.top;
  let over: Held | undefined;
  const seen = [text(steps)];
  for (const to of ys)
    while (y !== to) {
      y += Math.sign(to - y);
      for (let k = 0; ; k++) {
        if (k > 40) throw new Error(`does not settle at ${y}: ${text(steps)}`);
        const n = next(layout(steps), h, { top: y, bottom: y + tall });
        over = n.over;
        if (!n.to) break;
        steps = arrange(steps, h, n.to);
        seen.push(text(steps));
      }
    }
  return { steps, over, seen };
}
const step = (id: string): Held => ({ kind: 'step', id });

describe('dragging a step', () => {
  it('goes between its neighbors, past the far side of each', () => {
    expect(text(drag(list('a b c'), step('a'), [56 + 14]).steps)).toBe('b a c');
    expect(text(drag(list('a b c'), step('a'), [130]).steps)).toBe('b c a');
    expect(text(drag(list('a b c'), step('c'), [-20]).steps)).toBe('c a b');
  });
  it('rests over the middle of a step without passing it', () => {
    const d = drag(list('a b c'), step('a'), [56]);
    expect(d.over).toEqual(step('b'));
    expect(text(d.steps)).toBe('a b c');
  });
  it('goes back the way it came', () => {
    for (const s of ['a b c d', 'a b:w c:w d', 'a b:set c:set d']) expect(text(drag(list(s), step('a'), [400, -30]).steps)).toBe(s);
  });
  it('rests over a group, then goes in at its top, through it and out', () => {
    expect(drag(list('a b:w c:w d'), step('a'), [56]).over).toEqual({ kind: 'group', id: 'w' });
    expect(drag(list('a b:w c:w d'), step('a'), [400]).seen).toEqual(['a b:w c:w d', 'a:w b:w c:w d', 'b:w a:w c:w d', 'b:w c:w a:w d', 'b:w c:w a d', 'b:w c:w d a']);
  });
  it('leaves its group past either edge, and not before', () => {
    const s = list('a b:w c:w d');
    expect(drag(s, step('b'), [56 + 2]).seen.length).toBe(1);
    expect(text(drag(s, step('b'), [10]).steps)).toBe('a b c:w d');
    expect(text(drag(s, step('c'), [56 + 46 + 54 + 40]).steps)).toBe('a b:w c d');
  });
  it('does not go into a setlist group, nor out of one', () => {
    expect(drag(list('a b:set c:set d'), step('a'), [400]).seen).toEqual(['a b:set c:set d', 'b:set c:set a d', 'b:set c:set d a']);
    expect(drag(list('a b:set c:set d'), step('b'), [400, -200]).seen).toEqual(['a b:set c:set d', 'a c:set b:set d', 'a b:set c:set d']);
  });
});

describe('dragging a group', () => {
  it('moves whole, past steps and groups, and groups with neither', () => {
    const d = drag(list('a:w b:w c d:v e:v f'), { kind: 'group', id: 'w' }, [500]);
    expect(d.seen).toEqual(['a:w b:w c d:v e:v f', 'c a:w b:w d:v e:v f', 'c d:v e:v a:w b:w f', 'c d:v e:v f a:w b:w']);
    expect(d.over).toBeUndefined();
  });
});

it('settles at every height, for every row, and never splits a group or loses a step', () => {
  for (const s of ['a b c:w d:w e f:set g:set h', 'a:w b c:v', 'a:set b:w c:w d', 'a:w b:w c:v d:v e'])
    for (const h of [...list(s).map((x) => step(x.uid)), { kind: 'group', id: 'w' } as Held]) {
      if (h.kind === 'group' && !s.includes(':w')) continue;
      for (const t of drag(list(s), h, [700, -300, 700]).seen) {
        const l = list(t);
        expect([...l].map((x) => x.uid).sort().join('')).toBe(list(s).map((x) => x.uid).sort().join(''));
        const runs = l.map((x) => x.group).filter((g, i, all) => g && g !== all[i - 1]);
        expect(new Set(runs).size).toBe(runs.length);
        const set = (z: Ordered[]) => z.filter((x) => x.group === LOCKED).map((x) => x.uid).sort().join('');
        expect(set(l)).toBe(set(list(s)));
      }
    }
});

describe('letting go over something', () => {
  it('puts the step under the one it was dropped on, above or below', () => {
    expect(text(under(list('a b c'), 'a', 'c'))).toBe('b c a');
    expect(text(under(list('a b c'), 'c', 'a'))).toBe('a c b');
  });
  it('puts it last in a group', () => {
    expect(text(append(list('a b:w c:w d'), 'a', 'w'))).toBe('b:w c:w a:w d');
    expect(text(append(list('a b'), 'a', 'gone'))).toBe('a b');
  });
});
