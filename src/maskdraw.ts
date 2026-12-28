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
// What a part reads comes in through `Reads`: the photo's pixels, the
// setlist's named masks and pieces, and refined parts, which only the
// engine draws.

import { UNITS, letters } from './letters';
import { into } from './collage';
import { asCut, type CopyOf, type Lists } from './lists';
import type { Picture } from './maskcolor';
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

/** A part as the engine draws it, 0 to 255 a pixel. */
export interface Light {
  w: number;
  h: number;
  v: ArrayLike<number>;
}

/** What parts are drawn from, beside themselves. */
export interface Reads {
  /** The setlist's named masks and pieces. */
  lists?: Lists;
  /** The photo itself, or the picture as it reaches the step; null until it
   *  is there: a part that reads it is empty meanwhile. */
  picture?: (original: boolean) => Picture | null;
  /** A refined part, edges and all; null until it is there: it is drawn
   *  without refining meanwhile. */
  edges?: (op: MaskOp) => Light | null;
  /** Where the two lie, in shares of the photo (all of it by default). */
  pictureOn?: Box;
  edgesOn?: Box;
}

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

/** The lightest touch still draws a line this much of the brush wide. */
const THINNEST = 0.12;

/**
 * Paint a stroke's segments, from point `from` on, into `out`: each pixel
 * keeps the largest value any segment gives it, so joints are not painted
 * twice and a stroke can be added to as it grows. Size and flow go evenly from
 * one point to the next, by the pen's pressure. Returns the pixels it may have
 * touched.
 */
export function drawStroke(out: Layer, s: Stroke, photo: Box, from = 0): Box | null {
  const full = strokeRadius(s, photo);
  const n = s.points.length / 2;
  const press = s.press ?? 'flow';
  const force = (i: number) => s.pressure?.[i] ?? 1;
  const at = (i: number) => ({
    x: photo.x + s.points[i * 2] * photo.w,
    y: photo.y + s.points[i * 2 + 1] * photo.h,
    r: press === 'flow' ? full : Math.max(0.5, full * (THINNEST + (1 - THINNEST) * force(i))),
    flow: (s.flow ?? 1) * (press === 'size' ? 1 : force(i)),
  });
  let touched: Box | null = null;
  const last = Math.max(1, n - 1);
  for (let i = Math.max(0, from); i < last; i++) {
    const a = at(i);
    const b = n > 1 ? at(i + 1) : a;
    const most = Math.max(a.r, b.r);
    const reach = meet(
      whole({ x: Math.min(a.x, b.x) - most, y: Math.min(a.y, b.y) - most, w: Math.abs(a.x - b.x) + 2 * most, h: Math.abs(a.y - b.y) + 2 * most }),
      out,
    );
    if (!reach.w || !reach.h) continue;
    touched = around(touched, reach);
    const [dx, dy, dr, df] = [b.x - a.x, b.y - a.y, b.r - a.r, b.flow - a.flow];
    const len2 = dx * dx + dy * dy;
    for (let y = reach.y; y < reach.y + reach.h; y++) {
      const py = y + 0.5;
      let k = (y - out.y) * out.w + reach.x - out.x;
      for (let x = reach.x; x < reach.x + reach.w; x++, k++) {
        const px = x + 0.5;
        const t = len2 > 0 ? Math.min(1, Math.max(0, ((px - a.x) * dx + (py - a.y) * dy) / len2)) : 0;
        const ex = px - (a.x + t * dx);
        const ey = py - (a.y + t * dy);
        const d2 = ex * ex + ey * ey;
        const r = a.r + t * dr;
        if (d2 >= r * r) continue;
        const edge = edgeWidth(r, s.hardness);
        const solid = Math.max(0, r - edge);
        // Inside `solid` the brush is full: no root to take.
        const v = (d2 <= solid * solid ? 1 : softEdge(r, Math.sqrt(d2), edge)) * (a.flow + t * df);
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

/** A text's outlines as closed lines of points, for an engine-exact fill:
 *  `x`, `y` is its box's corner and `em` its size, in pixels. */
export function outlineOf(path: string, x: number, y: number, em: number): Pt[][] {
  const out: Pt[][] = [];
  let line: Pt[] = [];
  const s = em / UNITS;
  for (const [, command, rest] of path.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const n = rest ? rest.split(' ').map(Number) : [];
    const p = (i: number): Pt => [x + n[i] * s, y + n[i + 1] * s];
    if (command === 'M') line = [p(0)];
    else if (command === 'L') line.push(p(0));
    else if (command === 'Z') {
      if (line.length > 2) out.push(line);
      line = [];
    } else {
      const a = line.at(-1)!;
      // A quadratic as the same cubic, as the engine has it.
      const third = (q: Pt): Pt => [q[0] + ((p(0)[0] - q[0]) * 2) / 3, q[1] + ((p(0)[1] - q[1]) * 2) / 3];
      if (command === 'Q') flatten(a, third(a), third(p(2)), p(2), line);
      else flatten(a, p(0), p(2), p(4), line);
    }
  }
  return out;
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

/** An ellipse's outline in pixels: a polygon with enough sides that none
 *  strays more than a twentieth of a pixel from the curve. */
export function ellipseOutline(op: { center: Pt; size: Pt; angle?: number }, photo: Box): Pt[] {
  const long = Math.max(photo.w, photo.h);
  const [cx, cy] = [photo.x + op.center[0] * photo.w, photo.y + op.center[1] * photo.h];
  const [ru, rv] = [op.size[0] * long * 0.5, op.size[1] * long * 0.5];
  // A side spanning the angle t of a circle of radius r bows r t^2 / 8.
  const n = Math.min(8192, Math.max(16, Math.ceil(2 * Math.PI * Math.sqrt(Math.max(ru, rv) / (8 * 0.05)))));
  const a = ((op.angle ?? 0) * Math.PI) / 180;
  const [cos, sin] = op.angle ? [Math.cos(a), Math.sin(a)] : [1, 0];
  return Array.from({ length: n }, (_, i): Pt => {
    const t = (2 * Math.PI * i) / n;
    const [u, v] = [ru * Math.cos(t), rv * Math.sin(t)];
    return [cx + u * cos - v * sin, cy + u * sin + v * cos];
  });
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
export const fillOutline = (out: Layer, outline: Pt[]): void => fillOutlines(out, [outline]);

/** Fill several together, as letters are: one running the other way inside
 *  another is a hole. */
export function fillOutlines(out: Layer, outlines: Pt[][]): void {
  const { w, h } = out;
  const edges: Edge[] = [];
  for (const outline of outlines) {
    if (outline.length < 3) continue;
    const pts = outline.map(([x, y]): Pt => [x - out.x, y - out.y]);
    pts.forEach((p, i) => clipX(p, pts[(i + 1) % pts.length], w, edges));
  }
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
// Growing and shrinking (the engine's `mask/edge.rs`)

/**
 * Move every edge out by `d` pixels, or in below 0, keeping its softness:
 * each pixel takes the largest value within `d` of it (a dilation by a disc);
 * shrinking does the same to what is not covered. Past the edge of `l` there
 * is nothing, so a shape that runs off the photo stays at its edge.
 */
export function growEdges(l: Layer, d: number): void {
  const r = Math.abs(d);
  if (!r) return;
  // What is covered, and a pixel around it: nothing past that matters.
  const box = covered(l);
  if (!box) return;
  const out = d > 0;
  const reach = Math.ceil(r);
  const at = meet(grow(box, out ? reach : 1), l);
  const c = cut(l, at);
  if (!out) flip(c.v);
  // A distance between two whole pixels is a mix of the discs either side, so
  // the slider moves smoothly. Once it is many pixels the nearest one will do.
  const low = r < 8 ? Math.floor(r) : Math.round(r);
  const part = r < 8 ? r - low : 0;
  const a = dilate(c, low);
  if (part > 0) {
    const b = dilate(c, low + 1);
    for (let i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * part;
  }
  if (!out) flip(a);
  for (let y = 0; y < c.h; y++) l.v.set(a.subarray(y * c.w, (y + 1) * c.w), (c.y - l.y + y) * l.w + c.x - l.x);
}

const flip = (v: Float32Array) => {
  for (let i = 0; i < v.length; i++) v[i] = 1 - v[i];
};

/** The smallest box around every pixel of `l` that is not 0. */
function covered(l: Layer): Box | null {
  let [x0, y0, x1, y1] = [l.w, l.h, -1, -1];
  for (let y = 0, k = 0; y < l.h; y++, k += l.w) {
    let a = 0;
    while (a < l.w && l.v[k + a] === 0) a++;
    if (a === l.w) continue;
    let b = l.w - 1;
    while (l.v[k + b] === 0) b--;
    if (y0 > y) y0 = y;
    y1 = y;
    if (a < x0) x0 = a;
    if (b > x1) x1 = b;
  }
  return y1 < 0 ? null : { x: l.x + x0, y: l.y + y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * The largest value within a disc of radius `r` around each pixel. The disc is
 * a stack of rows, each a run of pixels; the largest of any run comes from two
 * overlapping runs of a power of two in length, and those double from one
 * length to the next, so each source row is one pass for each row it reaches.
 */
function dilate({ w, h, v }: Layer, r: number): Float32Array {
  if (r === 0) return v.slice();
  const out = new Float32Array(w * h);
  // Rows of the disc, the shortest run first: its ends, then in to its middle.
  const discs = Array.from({ length: r + 1 }, (_, i) => r - i).map((dy) => ({ dy, len: 2 * Math.floor(Math.sqrt(r * r - dy * dy) + 0.5) + 1 }));
  // A source row with `r` empty pixels on both sides, so no run needs cutting.
  const runs = new Float32Array(w + 2 * r);
  for (let sy = 0; sy < h; sy++) {
    const row = v.subarray(sy * w, (sy + 1) * w);
    if (row.every((x) => x === 0)) continue;
    runs.fill(0);
    runs.set(row, r);
    let span = 1;
    for (const { dy, len } of discs) {
      while (span * 2 <= len) {
        // In place, left to right: what is read ahead is still the shorter run's.
        for (let x = 0, n = runs.length - span; x < n; x++) if (runs[x + span] > runs[x]) runs[x] = runs[x + span];
        span *= 2;
      }
      const a = r - (len >> 1);
      const b = a + len - span;
      for (const y of dy ? [sy - dy, sy + dy] : [sy]) {
        if (y < 0 || y >= h) continue;
        for (let x = 0, o = y * w; x < w; x++, o++) {
          const m = runs[a + x] > runs[b + x] ? runs[a + x] : runs[b + x];
          if (m > out[o]) out[o] = m;
        }
      }
    }
  }
  return out;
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
// Copies of a piece (the engine's `collage.rs`)

/** A copy, seen from the pixels it is drawn on: the way back from one of them
 *  to the original, and the pixels there that could be seen. */
interface Way {
  copy: CopyOf;
  /** x, y there: `m[0] * x + m[1] * y + tx`, `m[2] * x + m[3] * y + ty`. */
  m: number[];
  tx: number;
  ty: number;
  from: Box;
}

function wayBack(area: Box, copy: CopyOf, center: Pt, photo: Box, canvas: Box): Way | null {
  const size = { w: photo.w, h: photo.h };
  const back = (x: number, y: number): Pt => {
    const [u, v] = into(copy, center, [x - photo.x, y - photo.y], size);
    return [photo.x + u * photo.w, photo.y + v * photo.h];
  };
  // The way back is straight: a corner, and a step each way.
  const o = back(0, 0);
  const [ix, iy] = [back(1, 0), back(0, 1)];
  const m = [ix[0] - o[0], iy[0] - o[0], ix[1] - o[1], iy[1] - o[1]];
  let [tx, ty] = o;
  if ((copy.scale ?? 1) === 1 && (copy.angle ?? 0) % 90 === 0) {
    // Pixels onto pixels, as the engine puts them.
    for (let i = 0; i < 4; i++) m[i] = Math.round(m[i]);
    const snap = (t: number, a: number, b: number) => Math.round(t - (0.5 - (a + b) / 2)) + 0.5 - (a + b) / 2;
    [tx, ty] = [snap(tx, m[0], m[1]), snap(ty, m[2], m[3])];
  }
  const at = (x: number, y: number): Pt => [m[0] * x + m[1] * y + tx, m[2] * x + m[3] * y + ty];
  const from = meet(whole(boundsOf(cornersOf(area).map(([x, y]) => at(x, y)), 3)), whole(canvas));
  return from.w && from.h ? { copy, m, tx, ty, from } : null;
}

const cornersOf = (b: Box): Pt[] => [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]];

/** The box around some points, and `more` on every side. */
function boundsOf(pts: Pt[], more: number): Box {
  const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
  const [x, y] = [Math.min(...xs) - more, Math.min(...ys) - more];
  return { x, y, w: Math.max(...xs) + more - x, h: Math.max(...ys) + more - y };
}

/** Where a layer is not empty. */
function inked(l: Layer): Box | null {
  let [x0, y0, x1, y1] = [l.w, l.h, 0, 0];
  for (let y = 0; y < l.h; y++) {
    const o = y * l.w;
    let a = 0;
    while (a < l.w && !l.v[o + a]) a++;
    if (a === l.w) continue;
    let b = l.w;
    while (!l.v[o + b - 1]) b--;
    [x0, x1, y0, y1] = [Math.min(x0, a), Math.max(x1, b), Math.min(y0, y), y + 1];
  }
  return x1 > x0 ? { x: l.x + x0, y: l.y + y0, w: x1 - x0, h: y1 - y0 } : null;
}

/** Add copies of an outline to `out`: `draw` draws the outline over a box. */
function drawCopies(out: Layer, copies: CopyOf[], center: Pt, photo: Box, canvas: Box, draw: (b: Box) => Layer): void {
  const ways = copies.flatMap((c) => wayBack(out, c, center, photo, canvas) ?? []);
  // They mostly need the same pixels of the outline: drawn once for all,
  // unless they lie so far apart (zoomed in) that this is more to draw.
  const all = ways.reduce<Box | null>((b, w) => around(b, w.from), null);
  const shared = all && all.w * all.h <= ways.reduce((n, w) => n + w.from.w * w.from.h, 0) ? draw(all) : null;
  const ink = shared && inked(shared);
  for (const way of ways) {
    const c = shared ?? draw(way.from);
    const on = shared ? ink : inked(c);
    if (on) drawCopy(out, way, c, on);
  }
}

/** Add one copy of the outline `c`, which has something in it only `on` there. */
function drawCopy(out: Layer, { copy, m: [a, b, d, e], tx, ty }: Way, c: Layer, on: Box): void {
  // Only the pixels it can reach: that box, carried over to the copy.
  const det = a * e - b * d;
  const over = (x: number, y: number): Pt => [(e * (x - tx) - b * (y - ty)) / det, (a * (y - ty) - d * (x - tx)) / det];
  const box = meet(whole(boundsOf(cornersOf(grow(on, 1)).map(([x, y]) => over(x, y)), 1)), out);
  // Smaller than the original, each pixel is the mean of several of its.
  const n = Math.max(1, Math.ceil(1 / (copy.scale ?? 1) - 1e-9));
  const { w, h, v } = c;
  // This runs for every pixel of every copy: no arrays, no calls.
  for (let y = box.y; y < box.y + box.h; y++) {
    let k = (y - out.y) * out.w + box.x - out.x;
    for (let x = box.x; x < box.x + box.w; x++, k++) {
      let sum = 0;
      for (let j = 0; j < n; j++) {
        const sy = y + (j + 0.5) / n;
        for (let i = 0; i < n; i++) {
          const sx = x + (i + 0.5) / n;
          const fx = a * sx + b * sy + tx - 0.5 - c.x;
          const fy = d * sx + e * sy + ty - 0.5 - c.y;
          if (!(fx > -1 && fy > -1 && fx < w && fy < h)) continue;
          const qx = Math.floor(fx);
          const qy = Math.floor(fy);
          const l = qx >= 0;
          const r = qx + 1 < w;
          const t = qy >= 0;
          const u = qy + 1 < h;
          const o = qy * w + qx;
          const tl = l && t ? v[o] : 0;
          const tr = r && t ? v[o + 1] : 0;
          const bl = l && u ? v[o + w] : 0;
          const br = r && u ? v[o + w + 1] : 0;
          const gx = fx - qx;
          const top = tl + (tr - tl) * gx;
          sum += top + (bl + (br - bl) * gx - top) * (fy - qy);
        }
      }
      if (sum) out.v[k] = combine(out.v[k], sum / (n * n), 'add');
    }
  }
}

// ---------------------------------------------------------------------------
// Parts

/** Where what a part reads lies, in the pixels being drawn. */
const lies = (on: Box | undefined, photo: Box): Box =>
  on ? { x: photo.x + on.x * photo.w, y: photo.y + on.y * photo.h, w: on.w * photo.w, h: on.h * photo.h } : photo;

/** Masks inside masks go no deeper: a circle would never end. */
const DEEPEST = 12;

/** One part's shape before its edge is worked on. Inside a named mask
 *  (`depth` above 0) the photo itself is read, whatever the part says. */
export function drawShape(op: MaskOp, photo: Box, canvas: Box, area: Box, reads: Reads = {}, depth = 0): Layer {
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
    case 'text': {
      // Until its letters come from the server, the last ones; at first, none.
      const letter = letters.near(op);
      const em = op.size * Math.max(photo.w, photo.h);
      const [x, y] = at(op.at);
      if (letter) fillOutlines(out, outlineOf(letter.path, x + letter.dx * em, y, em));
      break;
    }
    case 'rect':
      fillOutline(out, rectOutline(op, photo));
      break;
    case 'ellipse':
      fillOutline(out, ellipseOutline(op, photo));
      break;
    case 'path':
      fillOutline(out, pathOutline(op.points, photo));
      break;
    case 'brightness': {
      const p = reads.picture?.(!!op.original);
      if (!p) break;
      const l = readOver({ w: p.w, h: p.h, v: p.brightness() }, 1, lies(reads.pictureOn, photo), area);
      inRange(l.v, op);
      return l;
    }
    case 'color': {
      const p = op.color?.length ? reads.picture?.(!!op.original) : null;
      return p ? readOver({ w: p.w, h: p.h, v: p.matching(op.color!) }, 1, lies(reads.pictureOn, photo), area) : out;
    }
    case 'mask':
      return drawNamed(op.mask, photo, canvas, area, reads, depth);
    case 'piece': {
      const p = reads.lists?.pieces?.[op.piece - 1];
      if (!p) break;
      // Always of the photo itself, so a cut is the same wherever it is used.
      const cut: Reads = { ...reads, picture: () => reads.picture?.(true) ?? null, edges: (o) => reads.edges?.(asCut(o)) ?? null };
      const outline = (b: Box) => drawNamed(p.mask, photo, canvas, b, cut, depth);
      if (op.which === 'original' || op.which === 'both') out.v.set(outline(area).v);
      if (op.which !== 'original') drawCopies(out, p.copy ?? [], p.center, photo, canvas, outline);
      break;
    }
  }
  return out;
}

/** One of the setlist's named masks, by its number. */
function drawNamed(n: number, photo: Box, canvas: Box, area: Box, reads: Reads, depth: number): Layer {
  const m = reads.lists?.masks?.[n - 1];
  return m && depth < DEEPEST ? drawMask(m, photo, canvas, area, reads, depth + 1) : layerOf(area);
}

/** Edge work this wide in pixels is drawn smaller: a feather that wide holds
 *  no detail, and an edge moved that far would take too long. */
const FINE = 12;
const FINE_GROW = 24;

/** How a part's edge is worked on: the size it is drawn at (a share of the
 *  screen's); there, how far its edge moves and its blur; and how far around
 *  it must be drawn for both. */
export function workOf(op: { feather?: number; grow?: number }, photo: Box): { s: number; d: number; k: number; margin: number } {
  const long = Math.max(photo.w, photo.h);
  const wide = (op.feather ?? 0) * long;
  const far = (op.grow ?? 0) * long;
  // The time to grow goes with the cube of the size: a cube root keeps it even.
  const s = Math.min(wide > FINE ? FINE / wide : 1, Math.abs(far) > FINE_GROW ? Math.cbrt(FINE_GROW / Math.abs(far)) : 1);
  const [d, k] = [far * s, Math.round(wide * s)];
  return { s, d, k, margin: Math.ceil(Math.abs(d)) + 3 * k };
}

const scaled = (b: Box, s: number): Box => ({ x: b.x * s, y: b.y * s, w: b.w * s, h: b.h * s });

/** The pixels, at the size a part is drawn, that `area` needs of it. */
export function needed(op: { feather?: number; grow?: number }, photo: Box, canvas: Box, area: Box): Box {
  const { s, margin } = workOf(op, photo);
  // One more pixel, for reading between them.
  return meet(whole(scaled(canvas, s)), grow(whole(scaled(area, s)), margin + (s < 1 ? 1 : 0)));
}

/** A shape (drawn over `needed`) with its edge moved and feathered, over
 *  `area`. */
export function worked(shape: Layer, op: { feather?: number; grow?: number }, photo: Box, canvas: Box, area: Box): Layer {
  const { s, d, k } = workOf(op, photo);
  const l = cut(shape, needed(op, photo, canvas, area));
  if (!l.w || !l.h) return layerOf(area);
  growEdges(l, d);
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

/** A refined part as the engine drew it, over `area`; null until it is there. */
export function settled(op: MaskOp, photo: Box, area: Box, reads: Reads): Layer | null {
  const l = op.refine ? reads.edges?.(op) : null;
  return l ? readOver(l, 255, lies(reads.edgesOn, photo), area) : null;
}

/** One part, edge work and all, over `area`. */
export function drawPart(op: MaskOp, photo: Box, canvas: Box, area: Box, reads: Reads = {}, depth = 0): Layer {
  const done = settled(op, photo, area, reads);
  if (done) return done;
  const { s } = workOf(op, photo);
  return worked(drawShape(op, scaled(photo, s), scaled(canvas, s), needed(op, photo, canvas, area), reads, depth), op, photo, canvas, area);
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

/** A whole mask over `area`. */
export function drawMask(mask: { invert?: boolean; op?: MaskOp[] }, photo: Box, canvas: Box, area: Box, reads: Reads = {}, depth = 0): Layer {
  const m = layerOf(area);
  for (const op of mask.op ?? []) {
    if (!op.off) joinPart(m, drawPart(op, photo, canvas, area, reads, depth), op.mode, op.opacity ?? 1);
  }
  if (mask.invert) flip(m.v);
  return m;
}

/** `l`, whose values go up to `most` and which lies over `on`, read smoothly
 *  over `area`, 0 to 1. */
export function readOver(l: Light, most: number, on: Box, area: Box): Layer {
  const out = layerOf(area);
  const v = l.v;
  const clamp = (v: number, n: number) => Math.min(n - 1, Math.max(0, v));
  // Each column's two pixels, and how far between them.
  const [c0, c1, tx] = [new Int32Array(area.w), new Int32Array(area.w), new Float32Array(area.w)];
  for (let x = 0; x < area.w; x++) {
    const fx = ((area.x + x + 0.5 - on.x) / on.w) * l.w - 0.5;
    const i = Math.floor(fx);
    [c0[x], c1[x], tx[x]] = [clamp(i, l.w), clamp(i + 1, l.w), fx - i];
  }
  for (let y = 0, k = 0; y < area.h; y++) {
    const fy = ((area.y + y + 0.5 - on.y) / on.h) * l.h - 0.5;
    const i = Math.floor(fy);
    const [r0, r1, ty] = [clamp(i, l.h) * l.w, clamp(i + 1, l.h) * l.w, fy - i];
    for (let x = 0; x < area.w; x++, k++) {
      const [a, b, t] = [c0[x], c1[x], tx[x]];
      out.v[k] = ((v[r0 + a] * (1 - t) + v[r0 + b] * t) * (1 - ty) + (v[r1 + a] * (1 - t) + v[r1 + b] * t) * ty) / most;
    }
  }
  return out;
}

/** Turn brightness into how far it lies in a range. */
function inRange(v: Float32Array, { low, high, soft }: { low: number; high: number; soft: number }): void {
  for (let k = 0; k < v.length; k++) {
    const l = v[k];
    v[k] =
      soft > 0
        ? Math.min(Math.min(1, Math.max(0, (l - (low - soft)) / soft)), Math.min(1, Math.max(0, (high + soft - l) / soft)))
        : low <= l && l <= high
          ? 1
          : 0;
  }
}
