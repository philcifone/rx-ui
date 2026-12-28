// A mask on the screen, kept part by part (`maskdraw`), so a change redraws
// only what it touches: a stroke being painted redraws the few pixels under
// it, a slider one part, and only a zoom or a pan everything.

import { partsIn } from './lists';
import { TINTS, type MaskLook, type MaskOp, type Stroke, type Tint } from './mask';
import {
  around,
  cut,
  drawShape,
  drawStroke,
  joinPart,
  joinStroke,
  meet,
  needed,
  settled,
  whole,
  workOf,
  worked,
  type Box,
  type Layer,
  type Reads,
} from './maskdraw';

/** How strongly the color covers the picture where the mask is full. */
const COVER = 0.5;
/** The gray a cutout stands on. */
const GRAY = 138;

interface Part {
  key: string;
  /** A brush's strokes, each told apart, so one more is only added. */
  strokes: string[];
  /** The shape before its edge is worked on, over the pixels `needed`. */
  shape: Layer;
  /** The part as it joins the mask, over the area. */
  done: Layer;
}

const strokeKey = (s: Stroke) => {
  const p = s.points;
  return `${s.erase ? 1 : 0},${s.size},${s.hardness},${s.flow ?? 1},${s.pressure ? (s.press ?? 'flow') : ''},${p.length},${p[0]},${p[1]},${p.at(-2)},${p.at(-1)}`;
};

/** What a part looks like, a brush's strokes aside: with what is in the named
 *  masks and pieces it uses. */
function keyOf(op: MaskOp, { lists = {} }: Reads): string {
  if (op.shape === 'brush') return `brush,${op.feather ?? 0},${op.grow ?? 0},${op.refine ?? 0}`;
  const { mode: _m, opacity: _o, off: _f, ...looks } = op;
  const inside = op.shape === 'piece' ? [lists.pieces?.[op.piece - 1]] : [];
  return JSON.stringify([looks, ...inside, ...(isReference(op) ? partsIn([op], lists) : [])]);
}

const isReference = (op: MaskOp) => op.shape === 'mask' || op.shape === 'piece';

const scaled = (b: Box, s: number): Box => ({ x: b.x * s, y: b.y * s, w: b.w * s, h: b.h * s });

export class MaskView {
  private photo: Box = { x: 0, y: 0, w: 1, h: 1 };
  private canvas: Box = { x: 0, y: 0, w: 1, h: 1 };
  /** The pixels drawn: what is on screen of the canvas. */
  area: Box = { x: 0, y: 0, w: 0, h: 0 };
  private parts: Part[] = [];
  private ops: MaskOp[] = [];
  private invert = false;
  /** The whole mask over `area`. */
  mask: Layer = { ...this.area, v: new Float32Array(0) };
  /** A stroke being painted: its part, itself, and how much is drawn. */
  private live: { index: number; layer: Layer; points: number; erase: boolean; box: Box | null } | null = null;

  /** `reads` gives what the parts are drawn from, as it is now. */
  constructor(private readonly reads: () => Reads = () => ({})) {}

  /** The picture moved on the screen, or its size changed. */
  place(photo: Box, canvas: Box, screen: Box): void {
    this.photo = photo;
    this.canvas = canvas;
    this.area = meet(whole(canvas), whole(screen));
    this.mask = { ...this.area, v: new Float32Array(this.area.w * this.area.h) };
    this.parts = [];
    this.live = null;
    this.update(this.ops, this.invert);
  }

  /** The mask's parts now. Returns the pixels that changed. */
  update(ops: MaskOp[], invert: boolean): Box | null {
    const reads = this.reads();
    const was = this.ops;
    let dirty: Box | null = invert !== this.invert || ops.length !== was.length ? this.area : null;
    this.invert = invert;
    this.ops = ops;
    this.endLive();
    const old = this.parts;
    this.parts = ops.map((op, i) => {
      const before = was[i];
      if (before && ((before.opacity ?? 1) !== (op.opacity ?? 1) || before.mode !== op.mode)) dirty = this.area;
      const key = keyOf(op, reads);
      const strokes = op.shape === 'brush' ? op.stroke.map(strokeKey) : [];
      // The part as it was, here or where a move in the list put it.
      const same = (p: Part | undefined) => p?.key === key && p.strokes.every((s, k) => s === strokes[k]);
      const kept = same(old[i]) ? old[i] : old.find(same);
      if (kept && kept !== old[i]) dirty = this.area;
      if (kept && kept.strokes.length === strokes.length) return kept;
      if (kept && op.shape === 'brush') {
        let box: Box | null = null;
        for (const s of op.stroke.slice(kept.strokes.length)) box = around(box, this.paint(kept.shape, s, op));
        const part = { ...kept, strokes };
        if (box) dirty = around(dirty, this.rework(part, op, box));
        return part;
      }
      dirty = this.area;
      return this.draw(op, key, strokes);
    });
    if (dirty) this.join(dirty);
    return dirty;
  }

  /** Another picture to read came, or letters: what reads them is drawn again. */
  reread(): void {
    const lists = this.reads().lists;
    this.parts.forEach((p, i) => {
      if (partsIn([this.ops[i]], lists).some((op) => op.shape === 'brightness' || op.shape === 'color' || op.shape === 'text')) p.key = '';
    });
    this.update(this.ops, this.invert);
  }

  /** Refined parts came: they settle, on the photo's edges. Returns the pixels
   *  that changed. */
  settle(): Box | null {
    let some = false;
    const reads = this.reads();
    this.parts = this.ops.map((op, i) => {
      const done = settled(op, this.photo, this.area, reads);
      // Those inside a named mask are drawn with it.
      const again = !done && isReference(op) && partsIn([op], reads.lists).some((q) => q !== op && q.refine && reads.edges?.(q));
      some ||= !!done || again;
      return done ? { ...this.parts[i], done } : again ? this.draw(op, this.parts[i].key, []) : this.parts[i];
    });
    if (!some) return null;
    this.join(this.area);
    return this.area;
  }

  private draw(op: MaskOp, key: string, strokes: string[]): Part {
    const reads = this.reads();
    const { s } = workOf(op, this.photo);
    const shape = drawShape(op, scaled(this.photo, s), scaled(this.canvas, s), needed(op, this.photo, this.canvas, this.area), reads);
    const done = settled(op, this.photo, this.area, reads) ?? worked(shape, op, this.photo, this.canvas, this.area);
    return { key, strokes, shape, done };
  }

  /** Paint one finished stroke onto a brush. */
  private paint(brush: Layer, s: Stroke, op: MaskOp): Box | null {
    const one: Layer = { ...brush, v: new Float32Array(brush.v.length) };
    const box = drawStroke(one, s, scaled(this.photo, workOf(op, this.photo).s));
    if (box) joinStroke(brush, one, !!s.erase, box);
    return box;
  }

  /** Work on a part's edge again where `box` of its shape changed. */
  private rework(part: Part, op: MaskOp, box: Box, shape = part.shape): Box | null {
    const { s, margin } = workOf(op, this.photo);
    const reach = { x: box.x - margin - 1, y: box.y - margin - 1, w: box.w + 2 * margin + 2, h: box.h + 2 * margin + 2 };
    const at = meet(s === 1 ? (margin ? reach : box) : whole(scaled(reach, 1 / s)), this.area);
    if (!at.w || !at.h) return null;
    // As the engine refined it, if this is the part it saw: with a stroke on
    // top it is not, and the new stroke shows as it was painted.
    const done = shape === part.shape ? settled(op, this.photo, at, this.reads()) : null;
    const l = done ?? (margin ? worked(shape, op, this.photo, this.canvas, at) : cut(shape, at));
    for (let y = 0; y < at.h; y++) {
      part.done.v.set(l.v.subarray(y * at.w, (y + 1) * at.w), (at.y - part.done.y + y) * part.done.w + at.x - part.done.x);
    }
    return at;
  }

  /** The parts joined again within `box`. */
  private join(box: Box): void {
    const b = meet(box, this.area);
    const m = this.mask;
    for (let y = b.y; y < b.y + b.h; y++) {
      const o = (y - m.y) * m.w + b.x - m.x;
      m.v.fill(0, o, o + b.w);
    }
    // Every part shows, also one switched off, so it can be worked on.
    this.ops.forEach((op, i) => joinPart(m, this.parts[i].done, op.mode, op.opacity ?? 1, b));
    if (!this.invert) return;
    for (let y = b.y; y < b.y + b.h; y++) {
      for (let k = (y - m.y) * m.w + b.x - m.x, n = k + b.w; k < n; k++) m.v[k] = 1 - m.v[k];
    }
  }

  /** The stroke being painted, on brush `index`. Returns what changed. */
  stroke(index: number, s: Stroke): Box | null {
    const part = this.parts[index];
    const op = this.ops[index];
    if (!part || op?.shape !== 'brush') return null;
    const n = s.points.length / 2;
    if (this.live?.index !== index) {
      this.live = { index, layer: { ...part.shape, v: new Float32Array(part.shape.v.length) }, points: 0, erase: !!s.erase, box: null };
    }
    const l = this.live;
    if (n === l.points) return null;
    const box = drawStroke(l.layer, s, scaled(this.photo, workOf(op, this.photo).s), Math.max(0, l.points - 1));
    l.points = n;
    if (!box) return null;
    l.box = around(l.box, box);
    // The brush with the stroke, only around what is new.
    const { margin } = workOf(op, this.photo);
    const shown = cut(part.shape, { x: box.x - 2 * margin - 3, y: box.y - 2 * margin - 3, w: box.w + 4 * margin + 6, h: box.h + 4 * margin + 6 });
    joinStroke(shown, l.layer, l.erase);
    const dirty = this.rework(part, op, box, shown);
    if (dirty) this.join(dirty);
    return dirty;
  }

  /** The stroke ended: the brush is as it was, until `update` adds it. */
  endLive(): Box | null {
    const l = this.live;
    this.live = null;
    const part = l && this.parts[l.index];
    const op = l && this.ops[l.index];
    if (!l?.box || !part || !op) return null;
    const dirty = this.rework(part, op, l.box);
    if (dirty) this.join(dirty);
    return dirty;
  }
}

/** The mask as pixels to lay over the picture, `box` of it. */
export function paintMask(m: Layer, box: Box, look: MaskLook, tint: Tint, out: Uint8ClampedArray): void {
  const [r, g, b] = TINTS[tint];
  for (let y = 0, o = 0; y < box.h; y++) {
    let k = (box.y - m.y + y) * m.w + box.x - m.x;
    for (let x = 0; x < box.w; x++, k++, o += 4) {
      const v = m.v[k];
      if (look === 'color') {
        out[o] = r;
        out[o + 1] = g;
        out[o + 2] = b;
        out[o + 3] = v * COVER * 255;
      } else if (look === 'bw') {
        out[o] = out[o + 1] = out[o + 2] = v * 255;
        out[o + 3] = 255;
      } else {
        out[o] = out[o + 1] = out[o + 2] = GRAY;
        out[o + 3] = (1 - v) * 255;
      }
    }
  }
}
