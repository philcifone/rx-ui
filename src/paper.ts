// The canvas a finished picture lies on: a border round it, and shapes and
// words over or under it. The engine's `paper.rs`, for the page.
//
// Everything is measured by the picture: places are shares of its width and
// height, lengths of its longer side, and what lies on the border is below 0 or
// above 1. So a wider border moves nothing on the picture.
//
// Its printed size: the picture has so many of its pixels to the inch (`perInch`).
// - Unlocked, that is the dpi: every pixel is kept, and the dpi says how large.
// - Locked (`inches`, the paper's longer side), it follows from the inches, and
//   the file is made anew at `dpi`: fewer pixels, never more.

import type { Text } from './letters';
import { loopPath, type Pt } from './shapes';

export interface Paper {
  /** Left, top, right, bottom, as shares of the picture's longer side. */
  border: Sides;
  color: string;
  dpi?: number;
  inches?: number;
  /** From the bottom up. The picture is at the bottom when it is not listed. */
  item?: Item[];
}

export type Sides = [number, number, number, number];
export type Outline =
  | { shape: 'rect' | 'ellipse'; center: Pt; size: Pt; angle?: number }
  | { shape: 'path'; points: number[][]; loop?: boolean };
/** A drawn shape: what a Shape step has, and with the rest an item. */
export type Figure = Outline & {
    fill?: string;
    /** The far end of a gradient from `fill`, and which way it runs (0 is down). */
    fill_to?: string;
    turn?: number;
    /** Its border's width, a share of the longer side. */
    line?: number;
    line_color?: string;
  };
export type Drawing = { kind: 'shape'; off?: boolean } & Figure;
export type Words = { kind: 'text'; color: string; off?: boolean } & Text;
export type Item = { kind: 'photo' } | Drawing | Words;

export interface Size {
  w: number;
  h: number;
}
export interface Rect extends Size {
  x: number;
  y: number;
}

export const DPI = 300;
export const MAX_BORDER = 3;
/** What new words and lines are drawn in. */
export const INK = '#1d2021';
/** Colors offered first: paper's white, then Gruvbox's cream, ink, red, yellow, green
 *  and blue. The same in light and dark: a picture's colors do not follow the app's. */
export const COLORS = ['#ffffff', '#fbf1c7', INK, '#cc241d', '#d79921', '#98971a', '#458588'];

export const noPaper = (): Paper => ({ border: [0, 0, 0, 0], color: '#ffffff', dpi: DPI, item: [{ kind: 'photo' }] });

const round = (v: number, n = 1e6) => Math.round(v * n) / n;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const longer = (s: Size) => Math.max(s.w, s.h);

/** As the screens work on it: the picture listed, whatever was saved. */
export function opened(p: Paper | undefined): Paper {
  const paper = { ...noPaper(), ...structuredClone(p ?? {}) };
  const item = paper.item ?? [];
  if (!item.some((i) => i.kind === 'photo')) paper.item = [{ kind: 'photo' }, ...item];
  return paper;
}

/** As it is saved, without texts left empty; or undefined when it says nothing. */
export function tidied(p: Paper): Paper | undefined {
  const { item: all = [], inches, ...rest } = p;
  const item = all.filter((i) => i.kind !== 'text' || i.words.trim());
  const bare = item.length < 2;
  if (bare && !inches && (p.dpi ?? DPI) === DPI && p.border.every((b) => !b)) return undefined;
  return { ...rest, ...(inches ? { inches } : {}), ...(bare ? {} : { item }) };
}

/** What a paper looks like, to tell whether it changed. */
export const samePaper = (a: Paper | undefined, b: Paper | undefined): boolean => JSON.stringify(a && sorted(tidied(a))) === JSON.stringify(b && sorted(tidied(b)));
const sorted = (p: Paper | undefined) => p && { ...p, dpi: p.dpi ?? DPI };

/** The paper round a picture that lies at `at`, in the same units. */
export function paperRect(border: Sides, at: Rect): Rect {
  const [l, t, r, b] = border.map((v) => v * longer(at));
  return { x: at.x - l, y: at.y - t, w: at.w + l + r, h: at.h + t + b };
}

/** The same in shares of the picture. */
export const paperShares = (border: Sides, photo: Size): Rect => {
  const r = paperRect(border, { x: 0, y: 0, ...photo });
  return { x: r.x / photo.w, y: r.y / photo.h, w: r.w / photo.w, h: r.h / photo.h };
};

/** The file's size, as the engine works it out (`Paper::printed`). */
export function fileSize(p: Paper | undefined, photo: Size): Size {
  if (!p) return photo;
  const laid = (scale: number) => p.border.map((b) => Math.floor(b * longer(photo) * scale + 0.5));
  const [l, t, r, b] = laid(1);
  const whole = { w: l + photo.w + r, h: t + photo.h + b };
  const want = p.inches ? Math.floor(p.inches * (p.dpi ?? DPI) + 0.5) : Infinity;
  if (want >= longer(whole)) return whole;
  const full = paperRect(p.border, { x: 0, y: 0, ...photo });
  const scale = want / longer(full);
  const [sl, st, sr, sb] = laid(scale);
  const side = (long: number, border: number, most: number) => border + Math.min(most, Math.max(1, Math.floor(long * scale + 0.5) - border));
  return { w: side(full.w, sl + sr, photo.w), h: side(full.h, st + sb, photo.h) };
}

/** The picture's own pixels to a printed inch. */
export function perInch(p: Paper, photo: Size): number {
  return p.inches ? longer(paperRect(p.border, { x: 0, y: 0, ...photo })) / p.inches : (p.dpi ?? DPI);
}

/** The paper in inches. */
export function inchesOf(p: Paper, photo: Size): Size {
  const r = paperRect(p.border, { x: 0, y: 0, ...photo });
  const n = perInch(p, photo);
  return { w: r.w / n, h: r.h / n };
}

/** The dots per inch a print really gets. */
export const printDpi = (p: Paper, photo: Size): number => Math.min(p.dpi ?? DPI, perInch(p, photo));

/** The picture alone in inches, without its border. */
export const photoInches = (p: Paper, photo: Size): Size => {
  const n = perInch(p, photo);
  return { w: photo.w / n, h: photo.h / n };
};

/** The border in inches, or null when its sides are not all as wide. */
export function borderInches(p: Paper, photo: Size): number | null {
  const sides = p.border.map((b) => (b * longer(photo)) / perInch(p, photo));
  return Math.max(...sides) - Math.min(...sides) < 0.005 ? sides[0] : null;
}

/** The picture `inches` wide or high, locked, its border as wide in inches as it was. */
export function withPhoto(p: Paper, photo: Size, side: 'w' | 'h', inches: number): Paper {
  const n = photo[side] / inches;
  const border = p.border.map((b) => round(clamp((b * n) / perInch(p, photo), 0, MAX_BORDER))) as Sides;
  return { ...p, border, inches: round(longer(paperRect(border, { x: 0, y: 0, ...photo })) / n, 1e4) };
}

/** A border of `inches` all round; the picture keeps its size. */
export const withBorder = (p: Paper, photo: Size, inches: number): Paper => evened(p, photo, (inches * perInch(p, photo)) / longer(photo));

/** Another border, with as many of the picture's pixels to the inch. */
function bordered(p: Paper, photo: Size, border: number[]): Paper {
  const n = perInch(p, photo);
  const next = { ...p, border: border.map((b) => round(clamp(b, 0, MAX_BORDER))) as Sides };
  if (p.inches) next.inches = round(longer(paperRect(next.border, { x: 0, y: 0, ...photo })) / n, 1e4);
  return next;
}

/**
 * The lock beside the dpi. Closed, the inches hold and the pixels follow the
 * dpi; open, the pixels hold and the inches follow. Neither changes the size as
 * it is: opened, the dpi says how many the picture has.
 */
export function locked(p: Paper, photo: Size, on: boolean): Paper {
  if (on === !!p.inches) return p;
  const s = inchesOf(p, photo);
  if (on) return { ...p, inches: round(longer(s), 1e4) };
  const { inches: _i, ...rest } = p;
  return { ...rest, dpi: round(clamp(perInch(p, photo), 1, 10_000), 100) };
}

/**
 * A paper of `w` x `h` inches, locked, with the picture as large on it as fits,
 * in the middle, and as much of a border as before for the size of it.
 */
export function onPaper(p: Paper, photo: Size, w: number, h: number): Paper {
  const was = paperRect(p.border, { x: 0, y: 0, ...photo });
  const margin = (Math.min(...p.border) * longer(photo) * Math.max(w, h)) / longer(was);
  const s = Math.max(1e-9, Math.min((w - 2 * margin) / photo.w, (h - 2 * margin) / photo.h)); // inches a pixel
  const [x, y] = [(w / s - photo.w) / 2, (h / s - photo.h) / 2].map((v) => round(clamp(v / longer(photo), 0, MAX_BORDER)));
  return { ...p, border: [x, y, x, y], inches: round(Math.max(w, h), 1e4) };
}

/** A border of `m` all round. */
export const evened = (p: Paper, photo: Size, m: number): Paper => bordered(p, photo, [m, m, m, m]);

/** The same border all round, or the smallest paper of a ratio (long side
 *  first) round the picture and its narrowest border, the picture's way round. */
export function shaped(p: Paper, photo: Size, ratio: 'even' | [number, number]): Paper {
  const m = Math.min(...p.border) * longer(photo);
  if (ratio === 'even') return bordered(p, photo, [m, m, m, m].map((v) => v / longer(photo)));
  const r = photo.w >= photo.h ? ratio[0] / ratio[1] : ratio[1] / ratio[0];
  const w = Math.max(photo.w + 2 * m, (photo.h + 2 * m) * r);
  const [x, y] = [(w - photo.w) / 2, (w / r - photo.h) / 2].map((v) => v / longer(photo));
  return bordered(p, photo, [x, y, x, y]);
}

export type Side = 'l' | 't' | 'r' | 'b';
const SIDES: Side[] = ['l', 't', 'r', 'b'];

/** The frame pulled by its `sides`, `dx`, `dy` in the picture's longer side;
 *  within `snap` of the picture it stops at it. */
export function pulled(p: Paper, photo: Size, sides: Side[], dx: number, dy: number, snap: number): Paper {
  const out = { l: -dx, r: dx, t: -dy, b: dy };
  return bordered(
    p,
    photo,
    p.border.map((b, i) => {
      if (!sides.includes(SIDES[i])) return b;
      const v = b + out[SIDES[i]];
      return v < snap ? 0 : v;
    }),
  );
}

/**
 * The picture moved on the paper by shares of it, and made `k` times as large.
 * The paper keeps its shape and its inches, so the picture's pixels to the
 * inch give. It stays on the paper, and settles in the middle.
 */
export function placed(p: Paper, photo: Size, k: number, mx: number, my: number): { paper: Paper; mid: { x: boolean; y: boolean } } {
  const long = longer(photo);
  const [l, t, r, b] = p.border.map((v) => v * long);
  const [W, H] = [photo.w + l + r, photo.h + t + b];
  const z = clamp(k, Math.max(0.1 * (W / photo.w), (longer({ w: W, h: H }) - long) / (2 * MAX_BORDER * long)), Math.min(W / photo.w, H / photo.h));
  const mid = { x: false, y: false };
  const put = (lead: number, len: number, full: number, move: number, axis: 'x' | 'y') => {
    let at = (lead + len / 2) / full + move;
    mid[axis] = Math.abs(at - 0.5) < 0.012;
    if (mid[axis]) at = 0.5;
    const v = clamp((at * full) / z - len / 2, 0, full / z - len);
    return [v, full / z - len - v];
  };
  const [x0, x1] = put(l, photo.w, W, mx, 'x');
  const [y0, y1] = put(t, photo.h, H, my, 'y');
  const paper: Paper = { ...p, border: [x0, y0, x1, y1].map((v) => round(clamp(v / long, 0, MAX_BORDER))) as Sides };
  if (!p.inches) paper.dpi = round(clamp((p.dpi ?? DPI) / z, 1, 10_000), 100);
  return { paper, mid };
}

// ---------------------------------------------------------------------------
// Items. A box here is in the pixels of the picture `s`, wherever it is drawn.

/** The box round an item; a text's is as tall as its lines (`lines`, in ems). */
export function boxOf(it: Drawing | Words, s: Size, lines = 1.2): Rect {
  const long = longer(s);
  if (it.kind === 'text') return { x: it.at[0] * s.w, y: it.at[1] * s.h, w: it.width * long, h: lines * it.size * long };
  if (it.shape !== 'path') {
    const [w, h] = [it.size[0] * long, it.size[1] * long];
    const a = ((it.angle ?? 0) * Math.PI) / 180;
    const [c, n] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
    const [bw, bh] = [w * c + h * n, w * n + h * c];
    return { x: it.center[0] * s.w - bw / 2, y: it.center[1] * s.h - bh / 2, w: bw, h: bh };
  }
  const [xs, ys] = [it.points.map((p) => p[0] * s.w), it.points.map((p) => p[1] * s.h)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

const near = (v: number) => round(clamp(v, -3.9, 4.9), 1e5);

/** An item moved by `dx`, `dy` pixels. */
export function moved<T extends Drawing | Words>(it: T, dx: number, dy: number, s: Size): T {
  const to = (p: number[]) => p.map((v, i) => near(v + (i % 2 ? dy / s.h : dx / s.w)));
  if (it.kind === 'text') return { ...it, at: to(it.at) as Pt };
  if (it.shape === 'path') return { ...it, points: it.points.map(to) };
  return { ...it, center: to(it.center) as Pt };
}

/** An item pulled by its handle, `dx`, `dy` pixels: a text gets wider, a shape
 *  larger from its top left. */
export function resized<T extends Drawing | Words>(it: T, dx: number, dy: number, s: Size): T {
  const long = longer(s);
  if (it.kind === 'text') return { ...it, width: round(clamp(it.width + dx / long, it.size, 8), 1e5) };
  const box = boxOf(it, s);
  const [w, h] = [Math.max(0.01 * long, box.w + dx), Math.max(0.01 * long, box.h + dy)];
  if (it.shape === 'path') {
    const at = (v: number, i: number) => {
      const [n, o, was, now] = i % 2 ? [s.h, box.y, box.h, h] : [s.w, box.x, box.w, w];
      return near((o + ((v * n - o) * now) / Math.max(1e-6, was)) / n);
    };
    return { ...it, points: it.points.map((p) => p.map(at)) };
  }
  // A turned one grows evenly: its box says too little of its sides.
  const [kw, kh] = it.angle ? [(w + h) / (box.w + box.h), (w + h) / (box.w + box.h)] : [w / box.w, h / box.h];
  const [nw, nh] = [box.w * kw, box.h * kh];
  const size = [it.size[0] * kw, it.size[1] * kh].map((v) => round(clamp(v, 0.001, 4), 1e5)) as Pt;
  return { ...it, size, center: [near((box.x + nw / 2) / s.w), near((box.y + nh / 2) / s.h)] };
}

/** A shape drawn from one corner to the other, or along a line round it. */
export function drawnShape(kind: 'rect' | 'ellipse' | 'loop', line: Pt[], s: Size): Drawing | null {
  const paint = { kind: 'shape' as const, fill: '#d79921' };
  const [a, b] = [line[0], line.at(-1)!];
  if (kind === 'loop') {
    // Fitted as on a picture that holds it all: a line may leave this one.
    const points = loopPath(line, s.w, s.h);
    return points && { ...paint, shape: 'path', points, loop: true };
  }
  const long = longer(s);
  const size = [Math.abs(b[0] - a[0]) / long, Math.abs(b[1] - a[1]) / long].map((v) => round(Math.min(4, v), 1e5)) as Pt;
  if (Math.min(...size) < 0.001) return null;
  return { ...paint, shape: kind, center: [near((a[0] + b[0]) / 2 / s.w), near((a[1] + b[1]) / 2 / s.h)], size };
}

/** Whether a tap at `p` lands on it: the whole box, or its edge alone when it
 *  is only a border. */
export function hits(it: Drawing | Words, p: Pt, s: Size, slack: number, lines?: number): boolean {
  const b = boxOf(it, s, lines);
  const within = (m: number) => p[0] > b.x - m && p[0] < b.x + b.w + m && p[1] > b.y - m && p[1] < b.y + b.h + m;
  if (it.kind === 'text' || it.fill) return within(slack / 3);
  return within(slack) && !within(-slack);
}

/** A figure's gradient turned with it, `by` degrees clockwise. */
export function turnFill<T extends { fill_to?: string; turn?: number }>(f: T, by: number): T {
  if (!f.fill_to) return f;
  const { turn = 0, ...rest } = f;
  const next = Math.round(((((turn + by) % 360) + 540) % 360) - 180);
  return { ...rest, ...(next ? { turn: next } : {}) } as T;
}

/** A new rectangle in the middle of `within` (shares of a `w` x `h` picture). */
export function newFigure(w: number, h: number, within = { x: 0, y: 0, w: 1, h: 1 }): Figure {
  const side = (0.4 * Math.min(within.w * w, within.h * h)) / Math.max(w, h);
  return { shape: 'rect', center: [round(within.x + within.w / 2), round(within.y + within.h / 2)], size: [round(side * 1.5, 1e5), round(side, 1e5)], fill: '#d79921' };
}

const NAMES = { rect: 'Rectangle', ellipse: 'Ellipse', path: 'Shape' };

const [NAME_WORDS, NAME_CHARS] = [2, 18];
/** Words as a name: whole while short, else the first two, and '...'. */
function short(line: string): string {
  if (line.length <= NAME_CHARS) return line;
  const cut = [...line.split(/\s+/).slice(0, NAME_WORDS).join(' ')];
  return `${cut.slice(0, NAME_CHARS).join('').trimEnd()}...`;
}

/** What the lists call it: a text by its first line, its marks aside. */
export function itemName(it: Item): string {
  if (it.kind === 'photo') return 'Photo';
  if (it.kind === 'shape') return it.shape === 'path' && it.loop ? 'Loop' : NAMES[it.shape];
  const line = it.words.split('\n').map((l) => l.replace(/^(#{1,3}|-|\d+\.)\s+/, '').replace(/\*/g, '').trim());
  return short(line.find((l) => l) ?? 'Text');
}

/** Inches as typed or shown: 4, 8.5, 5.25. */
export const inchText = (v: number, unit: 'in' | 'cm' = 'in'): string => String(Number((v * (unit === 'cm' ? 2.54 : 1)).toFixed(2)));
