import { describe, expect, it } from 'vitest';
import {
  inUse,
  photoFrame,
  photoRect,
  toPhoto,
  addPoint,
  afterRemoval,
  brushScale,
  cleanTool,
  dragEnds,
  featherScale,
  fromPlain,
  grab,
  grabHandle,
  insertOp,
  kindOf,
  migrateMask,
  newComponent,
  opDetail,
  pasteOps,
  percent,
  plainOps,
  withKind,
  withMode,
  partName,
  growScale,
  signedPercent,
} from './mask';
import { drawMask } from './maskdraw';
import type { MaskMode, MaskOp } from './mask';

const brush = (mode: MaskMode = 'add'): MaskOp => ({ shape: 'brush', mode, stroke: [] });
const bright = (mode: MaskMode): MaskOp => ({ shape: 'brightness', mode, low: 0.5, high: 1, soft: 0.1 });
const modes = (ops: MaskOp[]) => ops.map((o) => `${o.shape}:${o.mode}`);

describe('insertOp', () => {
  it('keeps intersections last, so they limit everything else', () => {
    let ops: MaskOp[] = [];
    ops = insertOp(ops, brush()).ops;
    ops = insertOp(ops, bright('intersect')).ops;
    const r = insertOp(ops, brush('subtract'));
    expect(modes(r.ops)).toEqual(['brush:add', 'brush:subtract', 'brightness:intersect']);
    expect(r.index).toBe(1);
  });
});

describe('withMode', () => {
  it('moves a new intersection to the end and back out again', () => {
    let ops = [bright('add'), brush(), brush()];
    let r = withMode(ops, 0, 'intersect');
    expect(modes(r.ops)).toEqual(['brush:add', 'brush:add', 'brightness:intersect']);
    expect(r.order).toEqual([1, 2, 0]);
    ops = r.ops;
    r = withMode(ops, 2, 'subtract');
    expect(modes(r.ops)).toEqual(['brush:add', 'brush:add', 'brightness:subtract']);
    r = withMode(r.ops, 0, 'subtract');
    expect(modes(r.ops)).toEqual(['brush:subtract', 'brush:add', 'brightness:subtract']);
    expect(r.order).toEqual([0, 1, 2]);
  });

  it('reports where a component leaving the intersect group lands', () => {
    const ops = [brush(), bright('intersect'), bright('intersect')];
    const r = withMode(ops, 2, 'add');
    expect(modes(r.ops)).toEqual(['brush:add', 'brightness:add', 'brightness:intersect']);
    // The selection follows: old index 2 is now at 1.
    expect(r.order.indexOf(2)).toBe(1);
  });
});

describe('afterRemoval', () => {
  it('follows the selection or drops it', () => {
    expect(afterRemoval(3, [1])).toBe(2);
    expect(afterRemoval(1, [3])).toBe(1);
    expect(afterRemoval(1, [1])).toBeNull();
    expect(afterRemoval(null, [0])).toBeNull();
  });
});

describe('migrateMask', () => {
  it('folds runs of old stroke operations into brushes', () => {
    const old = {
      invert: true,
      feather: 0.01,
      op: [
        { shape: 'stroke', mode: 'add', size: 0.05, hardness: 0.4, points: [0.1, 0.1] },
        { shape: 'stroke', mode: 'subtract', size: 0.02, points: [0.2, 0.2] },
        { shape: 'radial', mode: 'add', from: [0.5, 0.5], to: [0.6, 0.5] },
        { shape: 'stroke', mode: 'add', size: 0.05, hardness: 0.5, points: [0.3, 0.3] },
      ],
    } as never;
    const m = migrateMask(old);
    expect(m.invert).toBe(true);
    // The mask-wide feather moves onto every component.
    expect('feather' in m).toBe(false);
    expect(m.op!.map((o) => o.feather)).toEqual([0.01, 0.01, 0.01]);
    for (const o of m.op!) delete o.feather;
    expect(modes(m.op!)).toEqual(['brush:add', 'radial:add', 'brush:add']);
    expect(m.op![0]).toEqual({
      shape: 'brush',
      mode: 'add',
      stroke: [
        { size: 0.05, hardness: 0.4, points: [0.1, 0.1] },
        { size: 0.02, hardness: 0.5, points: [0.2, 0.2], erase: true },
      ],
    });
  });

  it('leaves a current mask alone', () => {
    const m = { invert: false, op: [brush(), { ...bright('intersect'), feather: 0.02 }] };
    expect(migrateMask(m)).toEqual(m);
    // A component's own feather wins over an old mask-wide one.
    const old = { ...m, feather: 0.05 } as never;
    expect(migrateMask(old).op!.map((o) => o.feather)).toEqual([0.05, 0.02]);
  });
});

describe('pasteOps', () => {
  it('keeps intersections last, copies deeply and reports where the pasted ones went', () => {
    const ops = [brush(), bright('intersect')];
    const copied = [bright('intersect'), { ...brush('subtract'), opacity: 0.5 }];
    const { ops: out, indices } = pasteOps(ops, copied);
    expect(modes(out)).toEqual(['brush:add', 'brush:subtract', 'brightness:intersect', 'brightness:intersect']);
    expect(indices).toEqual([1, 3]);
    expect(out[1].opacity).toBe(0.5);
    // Pasting twice gives independent copies.
    expect(out[3]).not.toBe(copied[0]);
  });
});

describe('newComponent', () => {
  it('starts an ellipse as a centered circle, two fifths of the long side across', () => {
    expect(newComponent('ellipse', 1.5, 0)).toEqual({ shape: 'ellipse', mode: 'add', center: [0.5, 0.5], size: [0.4, 0.4] });
  });

  it('starts a rectangle as half the picture each way, upright or not', () => {
    expect(newComponent('rect', 1.5, 0)).toMatchObject({ size: [0.5, 0.33333] });
    expect(newComponent('rect', 0.5, 0)).toMatchObject({ size: [0.25, 0.5] });
  });

  it('starts a loop as a path, and takes a part of the lists as it is', () => {
    expect(newComponent('loop', 1, 0)).toEqual({ shape: 'path', mode: 'add', points: [], loop: true });
    const use = { shape: 'piece', mode: 'add', piece: 2 } as const;
    expect(newComponent(use, 1, 0)).toBe(use);
  });

  it('makes a brightness range a limit once there is something to limit', () => {
    expect(newComponent('brightness', 1, 0).mode).toBe('add');
    expect(newComponent('brightness', 1, 2).mode).toBe('intersect');
  });
});

describe('opDetail', () => {
  it('counts a brush\'s strokes', () => {
    const s = { size: 0.05, hardness: 0.5, points: [0.5, 0.5] };
    expect(opDetail(brush())).toBe('no strokes yet');
    expect(opDetail({ shape: 'brush', mode: 'add', stroke: [s, s, { ...s, erase: true }] })).toBe('2 strokes, 1 erased');
    expect(opDetail(bright('add'))).toBe('50-100');
  });
});

describe('cleanTool', () => {
  it('replaces tools from before components', () => {
    expect(cleanTool({ tool: 'radial', size: 0.1 })).toMatchObject({ tool: 'paint', size: 0.1 });
    expect(cleanTool({ tool: 'erase' }).tool).toBe('erase');
    expect(cleanTool(null).tool).toBe('paint');
  });
});

describe('grab', () => {
  // A 200 x 100 display; the radial is centred at (100, 50), radius 30.
  const radial = { shape: 'radial', mode: 'add', from: [0.5, 0.5], to: [0.65, 0.5] } as Extract<MaskOp, { shape: 'radial' }>;
  const linear = { shape: 'linear', mode: 'add', from: [0.25, 0.5], to: [0.75, 0.5] } as Extract<MaskOp, { shape: 'linear' }>;

  it('finds a radial\'s ring, inside and outside', () => {
    expect(grab(radial, [130, 50], 200, 100, 8)).toBe('edge'); // the edge handle
    expect(grab(radial, [100, 21], 200, 100, 8)).toBe('edge'); // on the ring
    expect(grab(radial, [105, 55], 200, 100, 8)).toBe('move');
    expect(grab(radial, [10, 10], 200, 100, 8)).toBe('draw');
  });

  it('finds a linear\'s end lines and middle', () => {
    expect(grab(linear, [50, 50], 200, 100, 8)).toBe('from');
    expect(grab(linear, [52, 5], 200, 100, 8)).toBe('from'); // along the start line
    expect(grab(linear, [148, 90], 200, 100, 8)).toBe('to');
    expect(grab(linear, [100, 52], 200, 100, 8)).toBe('move');
    expect(grab(linear, [100, 90], 200, 100, 8)).toBe('draw');
  });
});

describe('grabHandle', () => {
  it('finds only the dots, the far one first', () => {
    const radial = { shape: 'radial', mode: 'add', from: [0.5, 0.5], to: [0.65, 0.5] } as Extract<MaskOp, { shape: 'radial' }>;
    expect(grabHandle(radial, [101, 50], 200, 100, 8)).toBe('move');
    expect(grabHandle(radial, [131, 50], 200, 100, 8)).toBe('edge');
    expect(grabHandle(radial, [115, 50], 200, 100, 8)).toBeNull(); // inside, not on a dot
    // A tiny circle: both dots in reach, and pulling it out wins.
    const tiny = { ...radial, to: [0.51, 0.5] as [number, number] };
    expect(grabHandle(tiny, [101, 50], 200, 100, 8)).toBe('edge');
  });
});

describe('dragEnds', () => {
  const from: [number, number] = [0.5, 0.5];
  const to: [number, number] = [0.6, 0.5];
  it('moves, resizes and redraws', () => {
    expect(dragEnds('move', from, to, [100, 50], [120, 60], 200, 100)).toEqual({ from: [0.6, 0.6], to: [0.7, 0.6] });
    expect(dragEnds('edge', from, to, [120, 50], [150, 50], 200, 100)).toEqual({ from, to: [0.75, 0.5] });
    expect(dragEnds('draw', from, to, [20, 10], [40, 10], 200, 100)).toEqual({ from: [0.1, 0.1], to: [0.2, 0.1] });
  });

  it('slides the solid end along the gradient without turning it', () => {
    // The ends are at (100, 50) and (120, 50) px: a drag up and left only
    // counts along the line, and it never passes the dashed end.
    expect(dragEnds('from', from, to, [100, 50], [20, 10], 200, 100)).toEqual({ from: [0.1, 0.5], to });
    expect(dragEnds('from', from, to, [100, 50], [200, 90], 200, 100)).toEqual({ from: [0.58, 0.5], to });
  });

  it('turns with the dashed end, holding level near it', () => {
    // 40 px out and a hair low: level wins, at the dragged length.
    const level = dragEnds('to', from, to, [120, 50], [140, 51.5], 200, 100);
    expect(level.from).toEqual(from);
    expect(level.to[1]).toBe(0.5);
    expect(level.to[0]).toBeCloseTo(0.7, 3);
    // A real angle is kept: 30 degrees down.
    const r = (30 * Math.PI) / 180;
    const turned = dragEnds('to', from, to, [120, 50], [100 + 40 * Math.cos(r), 50 + 40 * Math.sin(r)], 200, 100);
    expect(turned.to[0]).toBeCloseTo((100 + 40 * Math.cos(r)) / 200, 4);
    expect(turned.to[1]).toBeCloseTo((50 + 40 * Math.sin(r)) / 100, 4);
  });
});

describe('addPoint', () => {
  it('skips points closer than the minimum and rounds the rest', () => {
    const pts: number[] = [];
    expect(addPoint(pts, 0.1234567, 0.5, 4, 1000, 1000)).toBe(true);
    expect(addPoint(pts, 0.125, 0.5, 4, 1000, 1000)).toBe(false); // 1.5 px away
    expect(addPoint(pts, 0.13, 0.5, 4, 1000, 1000)).toBe(true);
    expect(pts).toEqual([0.12346, 0.5, 0.13, 0.5]);
  });
});

describe('scales', () => {
  it('round-trip within their ranges', () => {
    for (const v of [0.005, 0.02, 0.06, 0.3]) expect(brushScale.fromSlider(brushScale.toSlider(v))).toBeCloseTo(v, 3);
    for (const v of [0, 0.004, 0.02, 0.1]) expect(featherScale.fromSlider(featherScale.toSlider(v))).toBeCloseTo(v, 4);
    expect(featherScale.toSlider(0.025)).toBe(500); // half way is a quarter of the range
  });

  it('format percentages', () => {
    expect(percent(0.0125)).toBe('1.3%');
    expect(percent(0.25)).toBe('25%');
  });
});

describe('masks and the crop (D-52)', () => {
  // The right half of a 256 x 128 photo, as in the core's test.
  const f = photoFrame({ x: 128, y: 0, w: 128, h: 128 }, 256, 128);

  it('matches the core frame', () => {
    expect(f).toEqual({ x: 0.5, y: 0, sx: 2, sy: 1, sl: 2 });
  });

  it('places the whole photo around the canvas on screen', () => {
    // The canvas shown 200 px wide at x 50: the photo is twice as wide,
    // starting a canvas-width to the left.
    expect(photoRect({ x: 50, y: 10, w: 200, h: 200 }, f)).toEqual({ x: -150, y: 10, w: 400, h: 200 });
  });

  it('moves a new component from the canvas onto the photo', () => {
    const r = toPhoto({ shape: 'radial', mode: 'add', from: [0.5, 0.5], to: [0.7, 0.5], hardness: 1 }, f);
    expect(r).toMatchObject({ from: [0.75, 0.5], to: [0.85, 0.5] });
    const q = toPhoto({ shape: 'rect', mode: 'add', center: [0.5, 0.5], size: [0.5, 0.5] }, f);
    expect(q).toMatchObject({ center: [0.75, 0.5], size: [0.25, 0.25] });
  });
});

describe('paint in and paint out, per part', () => {
  const photo = { x: 0, y: 0, w: 24, h: 16 };
  const box = (x: number, mode: MaskOp['mode'], opacity = 1): MaskOp => ({ shape: 'rect', mode, center: [x, 0.5], size: [0.4, 0.4], opacity });
  /** Kinds joined the plain way: start empty or full, then part by part. */
  const byHand = (ops: MaskOp[]) => {
    const parts = ops.map((op) => drawMask({ op: [{ ...op, mode: 'add', opacity: 1 }] }, photo, photo, photo).v);
    return parts[0].map((_, p) =>
      ops.reduce((m, op, i) => {
        const [v, o] = [parts[i][p], op.opacity ?? 1];
        return op.mode === 'add' ? m + o * v * (1 - m) : op.mode === 'subtract' ? m * (1 - o * v) : m * (1 - o + o * v);
      }, ops[0].mode === 'subtract' ? 1 : 0),
    );
  };

  it('draws each part as its kind says, starting where the first one says', () => {
    for (const a of ['add', 'subtract'] as const)
      for (const b of ['add', 'subtract'] as const) {
        const ops = [box(0.3, a), box(0.5, b, 0.6), box(0.6, a, 0.3)];
        const got = drawMask(fromPlain(ops), photo, photo, photo).v;
        byHand(ops).forEach((v, i) => expect(got[i]).toBeCloseTo(v, 5));
      }
  });

  it('reads a saved mask as it is, and writes the same one back', () => {
    for (const invert of [false, true]) {
      const m = { invert, op: [box(0.3, 'add'), box(0.5, 'subtract'), box(0.6, 'intersect')] };
      expect(m.op.map((op) => kindOf(m, op))).toEqual(invert ? ['out', 'in', 'intersect'] : ['in', 'out', 'intersect']);
      expect(fromPlain(plainOps(m))).toEqual(m);
    }
  });

  it('changing one part leaves what the others do', () => {
    const m = { invert: false, op: [box(0.3, 'add'), box(0.5, 'add'), box(0.6, 'subtract')] };
    const next = withKind(m, 0, 'out');
    expect(next.op.map((op) => kindOf(next, op))).toEqual(['out', 'in', 'out']);
    expect(next.invert).toBe(true);
    const back = withKind(next, 0, 'in');
    expect({ invert: back.invert, op: back.op }).toEqual(m);
  });

  it('a limit left alone paints', () => {
    expect(fromPlain([box(0.3, 'intersect')])).toEqual({ invert: false, op: [box(0.3, 'add')] });
    expect(fromPlain([box(0.3, 'intersect')], true)).toEqual({ invert: true, op: [box(0.3, 'add')] });
  });
});

describe('names', () => {
  const lists = { masks: [{ name: 'Coat' }], pieces: [{ mask: 1, center: [0.5, 0.5] as [number, number] }] };
  it('calls a part of the lists by its mask, and a loop a loop', () => {
    expect(partName({ shape: 'mask', mode: 'add', mask: 1 }, lists)).toBe('Coat');
    expect(partName({ shape: 'piece', mode: 'add', piece: 1 }, lists)).toBe('Coat, copies');
    expect(partName({ shape: 'piece', mode: 'add', piece: 1, which: 'original' }, lists)).toBe('Coat');
    expect(partName({ shape: 'piece', mode: 'add', piece: 1, which: 'both' }, lists)).toBe('Coat and copies');
    expect(partName({ shape: 'mask', mode: 'add', mask: 4 }, lists)).toBe('Mask');
    expect(partName({ shape: 'path', mode: 'add', points: [], loop: true })).toBe('Loop');
  });
});

describe('growScale', () => {
  it('is nothing in the middle, where it catches, and the most at the ends', () => {
    expect([0, 495, 500, 508, 1000].map(growScale.fromSlider)).toEqual([-0.05, 0, 0, 0, 0.05]);
    for (const v of [-0.05, -0.0123, 0, 0.004, 0.05]) expect(growScale.fromSlider(growScale.toSlider(v))).toBeCloseTo(v, 4);
    expect([0.004, -0.02, 0].map(signedPercent)).toEqual(['+0.4%', '\u22122.0%', '0%']);
  });
});

describe('whether a mask is in use', () => {
  const rect: MaskOp = { shape: 'rect', mode: 'add', center: [0.5, 0.5], size: [0.5, 0.5] };
  it('takes a part that is on and has something in it', () => {
    expect(inUse({ op: [rect] })).toBe(true);
    expect(inUse({ op: [{ ...rect, off: true }, rect] })).toBe(true);
    for (const mask of [undefined, {}, { op: [] }, { off: true, op: [rect] }, { op: [{ ...rect, off: true }] }, { op: [{ shape: 'color', mode: 'add' } as MaskOp] }]) {
      expect(inUse(mask)).toBe(false);
    }
  });
});
