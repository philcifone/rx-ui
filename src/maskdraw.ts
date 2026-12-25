// A step's mask drawn in the browser, with the engine's own math
// (glitchrx-core's `mask.rs` and `fill.rs`), so what shows under a finger
// is the mask that renders. `maskdraw.test.ts` holds the two together:
// `fixtures/masks.json` is written by the engine.
//
// Everything is in the pixels of the picture being drawn on. `photo` is
// where the whole photo lies there: positions in a mask are shares of it,
// and lengths shares of its longer side. `canvas` is the part of it that
// exists (a crop, or the whole photo): a feather spreads up to its edge and
// no further. `area` is the part asked for, what is on screen.
//
// A brightness range is read from the picture, so it is not drawn here: the
// app gets it from its server and passes it in.

import type { MaskMode, MaskOp, Stroke } from './mask';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Whole pixels: a box of values, one a pixel, row by row. */
export interface Layer extends Box {
  v: Float32Array;
}

export type Pt = [number, number];

const layerOf = (b: Box): Layer => ({ x: b.x, y: b.y, w: b.w, h: b.h, v: new Float32Array(b.w * b.h) });

/** Where two boxes meet; w or h is 0 where they do not. */
export function meet(a: Box, b: Box): Box {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return { x, y, w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x), h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y) };
}

/** The smallest box around both; an empty one adds nothing. */
export function around(a: Box | null, b: Box | null): Box | null {
  if (!a?.w || !a.h) return b?.w && b.h ? b : null;
  if (!b?.w || !b.h) return a;
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

const grow = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, w: b.w + 2 * by, h: b.h + 2 * by });

/** The whole pixels a box touches. */
export function whole(b: Box): Box {
  const x = Math.floor(b.x + 1e-6);
  const y = Math.floor(b.y + 1e-6);
  return { x, y, w: Math.ceil(b.x + b.w - 1e-6) - x, h: Math.ceil(b.y + b.h - 1e-6) - y };
}

/** One part joined to the mask so far, at one pixel. */
export function combine(m: number, v: number, mode: MaskMode): number {
  return mode === 'add' ? m + v - m * v : mode === 'subtract' ? m * (1 - v) : m * v;
}

/** Even the hardest edge keeps a pixel of softness: anti-aliasing. */
const edgeWidth = (r: number, hardness: number) => Math.max(1, r * (1 - hardness));

/** Full inside a round shape of radius `r`, fading smoothly across `edge`. */
export function softEdge(r: number, d: number, edge: number): number {
  const s = Math.min(1, Math.max(0, (r - d) / edge));
  return s * s * (3 - 2 * s);
}

// ---------------------------------------------------------------------------
// Strokes

/** A stroke's radius in pixels. */
export const strokeRadius = (s: Stroke, photo: Box) => Math.max(0.5, s.size * Math.max(photo.w, photo.h) * 0.5);

/**
 * Paint a stroke's segments, from point `from` on, into `out`: each pixel
 * keeps the largest value any segment gives it, so joints are not painted
 * twice and a stroke can be added to as it grows. Returns the pixels it may
 * have touched.
 */
export function drawStroke(out: Layer, s: Stroke, photo: Box, from = 0): Box | null {
  const r = strokeRadius(s, photo);
  const edge = edgeWidth(r, s.hardness);
  // Inside this the brush is full: no root to take.
  const solid = Math.max(0, r - edge) ** 2;
  const r2 = r * r;
  const n = s.points.length / 2;
  const at = (i: number): Pt => [photo.x + s.points[i * 2] * photo.w, photo.y + s.points[i * 2 + 1] * photo.h];
  let touched: Box | null = null;
  const last = Math.max(1, n - 1);
  for (let i = Math.max(0, from); i < last; i++) {
    const [ax, ay] = at(i);
    const [bx, by] = n > 1 ? at(i + 1) : [ax, ay];
    const reach = meet(whole({ x: Math.min(ax, bx) - r, y: Math.min(ay, by) - r, w: Math.abs(ax - bx) + 2 * r, h: Math.abs(ay - by) + 2 * r }), out);
    if (!reach.w || !reach.h) continue;
    touched = around(touched, reach);
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    for (let y = reach.y; y < reach.y + reach.h; y++) {
      const py = y + 0.5;
      let k = (y - out.y) * out.w + reach.x - out.x;
      for (let x = reach.x; x < reach.x + reach.w; x++, k++) {
        const px = x + 0.5;
        const t = len2 > 0 ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
        const ex = px - (ax + t * dx);
        const ey = py - (ay + t * dy);
        const d2 = ex * ex + ey * ey;
        if (d2 >= r2) continue;
        const v = d2 <= solid ? 1 : softEdge(r, Math.sqrt(d2), edge);
        if (v > out.v[k]) out.v[k] = v;
      }
    }
  }
  return touched;
}

/** A finished stroke painted onto (or erased from) its brush. */
export function joinStroke(brush: Layer, stroke: Layer, erase: boolean, within: Box = brush): void {
  const b = meet(meet(brush, stroke), within);
  for (let y = b.y; y < b.y + b.h; y++) {
    let i = (y - brush.y) * brush.w + b.x - brush.x;
    let j = (y - stroke.y) * stroke.w + b.x - stroke.x;
    for (let x = 0; x < b.w; x++, i++, j++) {
      const v = stroke.v[j];
      if (v > 0) brush.v[i] = erase ? brush.v[i] * (1 - v) : brush.v[i] + v - brush.v[i] * v;
    }
  }
}

function drawBrush(out: Layer, strokes: Stroke[], photo: Box): void {
  for (const s of strokes) {
    const r = strokeRadius(s, photo);
    let box: Box | null = null;
    for (let i = 0; i < s.points.length; i += 2) {
      box = around(box, { x: photo.x + s.points[i] * photo.w - r, y: photo.y + s.points[i + 1] * photo.h - r, w: 2 * r, h: 2 * r });
    }
    const reach = box && meet(whole(box), out);
    if (!reach?.w || !reach.h) continue;
    const one = layerOf(reach);
    drawStroke(one, s, photo);
    joinStroke(out, one, !!s.erase);
  }
}

// ---------------------------------------------------------------------------
// Outlines, filled by exact area (the engine's `fill.rs`)

/** How far, in pixels, a flattened curve may stray from the true one. */
const TOLERANCE = 0.1;

/** A cubic from `a` to `d` as points along it, without `a`. */
function flatten(a: Pt, b: Pt, c: Pt, d: Pt, out: Pt[]): void {
  const bow = (p: Pt, q: Pt, r: Pt) => Math.hypot(p[0] - 2 * q[0] + r[0], p[1] - 2 * q[1] + r[1]);
  const n = Math.min(4096, Math.max(1, Math.ceil(Math.sqrt((0.75 * Math.max(bow(a, b, c), bow(b, c, d))) / TOLERANCE)) || 1));
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    const m = 1 - t;
    const [w0, w1, w2, w3] = [m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t];
    out.push([w0 * a[0] + w1 * b[0] + w2 * c[0] + w3 * d[0], w0 * a[1] + w1 * b[1] + w2 * c[1] + w3 * d[1]]);
  }
}

/** A pen path's outline in pixels. */
export function pathOutline(points: number[][], photo: Box): Pt[] {
  if (points.length < 2) return [];
  const px = (x: number, y: number): Pt => [photo.x + x * photo.w, photo.y + y * photo.h];
  const anchor = (p: number[]) => px(p[0], p[1]);
  const handle = (p: number[]) => (p.length === 4 ? px(p[2], p[3]) : null);
  const out = [anchor(points[0])];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    const [a, d, hp, hq] = [anchor(p), anchor(q), handle(p), handle(q)];
    // Leaves p along its handle, arrives at q along the mirror of q's.
    if (hp || hq) flatten(a, hp ?? a, hq ? [2 * d[0] - hq[0], 2 * d[1] - hq[1]] : d, d, out);
    else out.push(d);
  });
  out.pop(); // back on the first point
  return out;
}

/** A rectangle's corners in pixels, turned about its center. */
export function rectOutline(op: { center: Pt; size: Pt; angle?: number }, photo: Box): Pt[] {
  const long = Math.max(photo.w, photo.h);
  const [cx, cy] = [photo.x + op.center[0] * photo.w, photo.y + op.center[1] * photo.h];
  const [hu, hv] = [op.size[0] * long * 0.5, op.size[1] * long * 0.5];
  const a = ((op.angle ?? 0) * Math.PI) / 180;
  const [cos, sin] = op.angle ? [Math.cos(a), Math.sin(a)] : [1, 0];
  const corner = (u: number, v: number): Pt => [cx + u * hu * cos - v * hv * sin, cy + u * hu * sin + v * hv * cos];
  return [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
}

interface Edge {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  dir: number;
}

/** A side cut where it crosses the left and right of the box, the parts
 *  outside moved onto those sides, so every edge lands in the row. */
function clipX(a: Pt, b: Pt, w: number, out: Edge[]): void {
  const cuts = [0, 1];
  for (const side of [0, w]) {
    if (Math.min(a[0], b[0]) < side && side < Math.max(a[0], b[0])) cuts.push((side - a[0]) / (b[0] - a[0]));
  }
  cuts.sort((p, q) => p - q);
  const at = (t: number): Pt => (t === 0 ? a : t === 1 ? b : [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  for (let i = 0; i + 1 < cuts.length; i++) {
    let [p, q] = [at(cuts[i]), at(cuts[i + 1])];
    const mid = (p[0] + q[0]) / 2;
    if (mid <= 0) [p, q] = [[0, p[1]], [0, q[1]]];
    else if (mid >= w) [p, q] = [[w, p[1]], [w, q[1]]];
    if (p[1] < q[1]) out.push({ x0: p[0], y0: p[1], x1: q[0], y1: q[1], dir: 1 });
    else if (p[1] > q[1]) out.push({ x0: q[0], y0: q[1], x1: p[0], y1: p[1], dir: -1 });
  }
}

/** Fill a closed outline: each pixel gets the share of it covered. */
export function fillOutline(out: Layer, outline: Pt[]): void {
  if (outline.length < 3) return;
  const { w, h } = out;
  const edges: Edge[] = [];
  const pts = outline.map(([x, y]): Pt => [x - out.x, y - out.y]);
  pts.forEach((p, i) => clipX(p, pts[(i + 1) % pts.length], w, edges));
  if (!edges.length) return;
  edges.sort((a, b) => a.y0 - b.y0);
  const first = Math.max(0, Math.floor(edges[0].y0));
  const last = Math.min(h, Math.ceil(edges.reduce((m, e) => Math.max(m, e.y1), -Infinity)));
  const acc = new Float64Array(w + 2);
  let active: Edge[] = [];
  let next = 0;
  for (let y = first; y < last; y++) {
    while (next < edges.length && edges[next].y0 < y + 1) active.push(edges[next++]);
    active = active.filter((e) => e.y1 > y);
    acc.fill(0);
    for (const e of active) accumulate(acc, e, y, w);
    let sum = 0;
    for (let x = 0, k = y * w; x < w; x++, k++) {
      sum += acc[x];
      const a = Math.abs(sum);
      out.v[k] = a < 1e-9 ? 0 : a > 1 - 1e-9 ? 1 : a;
    }
  }
}

/** One edge's share of the row at `top` (font-rs's `draw_line`, by row). */
function accumulate(acc: Float64Array, e: Edge, top: number, w: number): void {
  const ya = Math.max(e.y0, top);
  const yb = Math.min(e.y1, top + 1);
  if (yb <= ya) return;
  const d = e.dir * (yb - ya);
  const slope = (e.x1 - e.x0) / (e.y1 - e.y0);
  const clamp = (x: number) => Math.min(w, Math.max(0, x));
  const xa = clamp(e.x0 + (ya - e.y0) * slope);
  const xb = clamp(e.x0 + (yb - e.y0) * slope);
  const x0 = Math.min(xa, xb);
  const x1 = Math.max(xa, xb);
  const i0 = Math.floor(x0);
  const i1 = Math.ceil(x1);
  if (i1 <= i0 + 1) {
    const mid = (x0 + x1) / 2 - i0;
    acc[i0] += d * (1 - mid);
    acc[i0 + 1] += d * mid;
    return;
  }
  const s = 1 / (x1 - x0);
  const f0 = x0 - i0;
  const a0 = 0.5 * s * (1 - f0) * (1 - f0);
  const f1 = x1 - i1 + 1;
  const am = 0.5 * s * f1 * f1;
  acc[i0] += d * a0;
  if (i1 === i0 + 2) acc[i0 + 1] += d * (1 - a0 - am);
  else {
    const a1 = s * (1.5 - f0);
    acc[i0 + 1] += d * (a1 - a0);
    for (let i = i0 + 2; i < i1 - 1; i++) acc[i] += d * s;
    acc[i1 - 1] += d * (1 - (a1 + (i1 - i0 - 3) * s) - am);
  }
  acc[i1] += d * am;
}

// ---------------------------------------------------------------------------
// Feather

/** Three box blurs of radius `k` each way, close to a Gaussian. The edges
 *  are extended, so a shape at the photo's edge is full there. */
export function blur(l: Layer, k: number): void {
  if (k <= 0) return;
  const { w, h } = l;
  const n = 2 * k + 1;
  let a = l.v;
  let b = new Float32Array(a.length);
  const sums = new Float64Array(w);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) {
      const o = y * w;
      const lo = a[o];
      const hi = a[o + w - 1];
      let s = lo * (k + 1);
      for (let i = 1; i <= k; i++) s += i < w ? a[o + i] : hi;
      for (let x = 0; x < w; x++) {
        b[o + x] = s / n;
        s += (x + k + 1 < w ? a[o + x + k + 1] : hi) - (x - k > 0 ? a[o + x - k] : lo);
      }
    }
    // Down the columns a row at a time, so memory is read in order.
    const row = (y: number) => Math.min(h - 1, Math.max(0, y)) * w;
    sums.fill(0);
    for (let y = -k; y <= k; y++) for (let x = 0, o = row(y); x < w; x++) sums[x] += b[o + x];
    for (let y = 0; y < h; y++) {
      const [o, add, sub] = [y * w, row(y + k + 1), row(y - k)];
      for (let x = 0; x < w; x++) {
        a[o + x] = sums[x] / n;
        sums[x] += b[add + x] - b[sub + x];
      }
    }
  }
}

/** A part of a layer, as a layer of its own. */
export function cut(l: Layer, area: Box): Layer {
  const b = meet(l, area);
  const out = layerOf(b);
  for (let y = 0; y < b.h; y++) {
    const from = (b.y + y - l.y) * l.w + b.x - l.x;
    out.v.set(l.v.subarray(from, from + b.w), y * b.w);
  }
  return out;
}

/** A layer drawn `s` times smaller, read back over `area`, smoothly. */
function enlarge(l: Layer, s: number, area: Box): Layer {
  const out = layerOf(area);
  const clamp = (v: number, n: number) => Math.min(n - 1, Math.max(0, v));
  for (let y = 0, k = 0; y < area.h; y++) {
    const fy = (area.y + y + 0.5) * s - 0.5 - l.y;
    const y0 = Math.floor(fy);
    const ty = fy - y0;
    const [r0, r1] = [clamp(y0, l.h) * l.w, clamp(y0 + 1, l.h) * l.w];
    for (let x = 0; x < area.w; x++, k++) {
      const fx = (area.x + x + 0.5) * s - 0.5 - l.x;
      const x0 = Math.floor(fx);
      const tx = fx - x0;
      const [c0, c1] = [clamp(x0, l.w), clamp(x0 + 1, l.w)];
      out.v[k] = (l.v[r0 + c0] * (1 - tx) + l.v[r0 + c1] * tx) * (1 - ty) + (l.v[r1 + c0] * (1 - tx) + l.v[r1 + c1] * tx) * ty;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Parts

/** One part's shape before its feather. */
export function drawShape(op: MaskOp, photo: Box, area: Box): Layer {
  const out = layerOf(area);
  const at = (p: Pt): Pt => [photo.x + p[0] * photo.w, photo.y + p[1] * photo.h];
  const each = (f: (x: number, y: number) => number) => {
    for (let y = 0, k = 0; y < area.h; y++) for (let x = 0; x < area.w; x++, k++) out.v[k] = f(area.x + x + 0.5, area.y + y + 0.5);
  };
  switch (op.shape) {
    case 'brush':
      drawBrush(out, op.stroke, photo);
      break;
    case 'linear': {
      const [a, b] = [at(op.from), at(op.to)];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const len2 = dx * dx + dy * dy;
      each((x, y) => (len2 < 1e-9 ? 1 : 1 - Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / len2))));
      break;
    }
    case 'radial': {
      const [a, b] = [at(op.from), at(op.to)];
      const r = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const edge = edgeWidth(r, op.hardness ?? 1);
      each((x, y) => softEdge(r, Math.hypot(x - a[0], y - a[1]), edge));
      break;
    }
    case 'rect':
      fillOutline(out, rectOutline(op, photo));
      break;
    case 'path':
      fillOutline(out, pathOutline(op.points, photo));
      break;
    case 'brightness':
      break; // the app's (see above)
    case 'ellipse':
    case 'color':
    case 'mask':
    case 'piece':
      break; // not drawn here yet, only by the engine
  }
  return out;
}

/** A feather this wide in pixels is drawn smaller: it holds no detail. */
const FINE = 12;

/** How a part's feather is drawn: its blur, the size it is drawn at (a
 *  share of the screen's), and how far around it must be drawn. */
export function featherOf(op: { feather?: number }, photo: Box): { k: number; s: number; margin: number } {
  const wide = (op.feather ?? 0) * Math.max(photo.w, photo.h);
  const s = wide > FINE ? FINE / wide : 1;
  const k = Math.round(wide * s);
  return { k, s, margin: 3 * k };
}

const scaled = (b: Box, s: number): Box => ({ x: b.x * s, y: b.y * s, w: b.w * s, h: b.h * s });

/** The pixels, at the size a part is drawn, that `area` needs of it. */
export function needed(op: { feather?: number }, photo: Box, canvas: Box, area: Box): Box {
  const { s, margin } = featherOf(op, photo);
  // One more pixel, for reading between them.
  return meet(whole(scaled(canvas, s)), grow(whole(scaled(area, s)), margin + (s < 1 ? 1 : 0)));
}

/** A shape (drawn over `needed`) with its feather, over `area`. */
export function feathered(shape: Layer, op: { feather?: number }, photo: Box, canvas: Box, area: Box): Layer {
  const { k, s } = featherOf(op, photo);
  const l = cut(shape, needed(op, photo, canvas, area));
  if (!l.w || !l.h) return layerOf(area);
  blur(l, k);
  if (s < 1) return enlarge(l, s, area);
  // Outside the canvas there is no mask.
  const inside = meet(l, area);
  if (inside.w === area.w && inside.h === area.h) return cut(l, area);
  const out = layerOf(area);
  const c = cut(l, area);
  for (let y = 0; y < c.h; y++) out.v.set(c.v.subarray(y * c.w, (y + 1) * c.w), (c.y - area.y + y) * area.w + c.x - area.x);
  return out;
}

/** One part, feather and all, over `area`. */
export function drawPart(op: MaskOp, photo: Box, canvas: Box, area: Box): Layer {
  const { s } = featherOf(op, photo);
  return feathered(drawShape(op, scaled(photo, s), needed(op, photo, canvas, area)), op, photo, canvas, area);
}

/** A part joined to the mask so far, within `area`. */
export function joinPart(m: Layer, part: Layer, mode: MaskMode, opacity: number, area: Box = m): void {
  const b = meet(meet(m, part), area);
  for (let y = b.y; y < b.y + b.h; y++) {
    let i = (y - m.y) * m.w + b.x - m.x;
    let j = (y - part.y) * part.w + b.x - part.x;
    for (let x = 0; x < b.w; x++, i++, j++) {
      const a = m.v[i];
      m.v[i] = a + (combine(a, part.v[j], mode) - a) * opacity;
    }
  }
}

/** A whole mask over `area`; `read` gives the parts the app must draw. */
export function drawMask(
  mask: { invert?: boolean; op?: MaskOp[] },
  photo: Box,
  canvas: Box,
  area: Box,
  read?: (op: MaskOp, index: number) => Layer | null,
): Layer {
  const m = layerOf(area);
  mask.op?.forEach((op, i) => {
    if (op.off) return;
    const part = op.shape === 'brightness' ? read?.(op, i) : drawPart(op, photo, canvas, area);
    if (part) joinPart(m, part, op.mode, op.opacity ?? 1);
  });
  if (mask.invert) for (let i = 0; i < m.v.length; i++) m.v[i] = 1 - m.v[i];
  return m;
}

/** The picture's brightness as it reaches the step, 0 to 255 a pixel. */
export interface Light {
  w: number;
  h: number;
  v: ArrayLike<number>;
}

/** `light`, which lies over `on`, read over `area`, 0 to 1. */
export function drawLight(light: Light, on: Box, area: Box): Layer {
  const out = layerOf(area);
  const clamp = (v: number, n: number) => Math.min(n - 1, Math.max(0, v));
  for (let y = 0, k = 0; y < area.h; y++) {
    const fy = ((area.y + y + 0.5 - on.y) / on.h) * light.h - 0.5;
    const y0 = Math.floor(fy);
    const [r0, r1, ty] = [clamp(y0, light.h) * light.w, clamp(y0 + 1, light.h) * light.w, fy - y0];
    for (let x = 0; x < area.w; x++, k++) {
      const fx = ((area.x + x + 0.5 - on.x) / on.w) * light.w - 0.5;
      const x0 = Math.floor(fx);
      const [c0, c1, tx] = [clamp(x0, light.w), clamp(x0 + 1, light.w), fx - x0];
      const v = light.v;
      out.v[k] = ((v[r0 + c0] * (1 - tx) + v[r0 + c1] * tx) * (1 - ty) + (v[r1 + c0] * (1 - tx) + v[r1 + c1] * tx) * ty) / 255;
    }
  }
  return out;
}

/** A brightness range over `area`, read from `light`, which lies over `on`. */
export function drawBrightness(op: { low: number; high: number; soft: number }, light: Light, on: Box, area: Box): Layer {
  const out = drawLight(light, on, area);
  const { low, high, soft } = op;
  const v = out.v;
  for (let k = 0; k < v.length; k++) {
    const l = v[k];
    v[k] =
      soft > 0
        ? Math.min(Math.min(1, Math.max(0, (l - (low - soft)) / soft)), Math.min(1, Math.max(0, (high + soft - l) / soft)))
        : low <= l && l <= high
          ? 1
          : 0;
  }
  return out;
}
