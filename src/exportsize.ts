// How large an export is made, for that file alone: whole, for a screen, for a print,
// or a size of your own. Nothing is cropped or enlarged: the picture fits inside the size asked
// for, its canvas with it, and is never given more pixels than it has.

import { fileSize, printDpi, type Paper, type Size } from './paper';

/** What the server takes: the finished picture's longer side, and its dots per inch. */
export interface Print {
  inches: number;
  dpi: number;
}
export type SizeId = 'full' | '4k' | 'web' | 'small' | '4x6' | '5x7' | '8x10' | '11x14' | '16x20' | 'a5' | 'a4' | 'a3' | 'pixels' | 'percent' | 'other';
export interface Preset {
  id: SizeId;
  name: string;
  /** The longer side. */
  px?: number;
  /** In inches. */
  paper?: [number, number];
}
const mm = (a: number, b: number): [number, number] => [a / 25.4, b / 25.4];
/** The menu, in its groups. */
export const GROUPS: { name?: string; sizes: Preset[] }[] = [
  { sizes: [{ id: 'full', name: 'Full size' }] },
  {
    name: 'Screen, by the longer side',
    sizes: [
      { id: '4k', name: '4K, 3840 px', px: 3840 },
      { id: 'web', name: 'Web, 2048 px', px: 2048 },
      { id: 'small', name: 'Small, 1080 px', px: 1080 },
    ],
  },
  {
    name: 'Print',
    sizes: [
      { id: '4x6', name: '4 x 6 in', paper: [4, 6] },
      { id: '5x7', name: '5 x 7 in', paper: [5, 7] },
      { id: '8x10', name: '8 x 10 in', paper: [8, 10] },
      { id: '11x14', name: '11 x 14 in', paper: [11, 14] },
      { id: '16x20', name: '16 x 20 in', paper: [16, 20] },
      { id: 'a5', name: 'A5, 14.8 x 21 cm', paper: mm(148, 210) },
      { id: 'a4', name: 'A4, 21 x 29.7 cm', paper: mm(210, 297) },
      { id: 'a3', name: 'A3, 29.7 x 42 cm', paper: mm(297, 420) },
    ],
  },
  {
    name: 'Your own',
    sizes: [
      { id: 'pixels', name: 'Pixels' },
      { id: 'percent', name: 'Percent' },
      { id: 'other', name: 'Print size' },
    ],
  },
];
export const SIZES: Preset[] = GROUPS.flatMap((g) => g.sizes);

export interface Choice {
  id: SizeId;
  dpi: number;
  /** A print size of your own: its sides, in inches. */
  sides: [number, number];
  /** Pixels: the width and height it fits in; null leaves that one free. */
  box: [number | null, number | null];
  /** Of the full size. */
  percent: number;
}
export const FULL: Choice = { id: 'full', dpi: 300, sides: [11, 14], box: [null, null], percent: 50 };

/** The least a side can be asked for, in pixels. */
export const LEAST = 30;
/** The numbers typed the last time, from storage; anything stale or broken is as it
 *  starts. The size itself is always full again: it is for one file. */
export function kept(saved: unknown): Choice {
  const s = (saved && typeof saved === 'object' ? saved : {}) as Record<string, unknown>;
  const num = <F>(v: unknown, lo: number, hi: number, or: F) => (typeof v === 'number' && v >= lo && v <= hi ? v : or);
  const two = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const [a, b] = two(s.sides), [w, h] = two(s.box);
  return {
    id: 'full',
    dpi: num(s.dpi, 30, 2400, FULL.dpi),
    sides: [num(a, 1, 100, FULL.sides[0]), num(b, 1, 100, FULL.sides[1])],
    box: [num(w, LEAST, 1e5, null), num(h, LEAST, 1e5, null)],
    percent: num(s.percent, 1, 100, FULL.percent),
  };
}

const plain: Paper = { border: [0, 0, 0, 0], color: '#ffffff' };
const long = (s: Size) => Math.max(s.w, s.h);

/** The choice as the server takes it; undefined for the file as it is. `photo` is
 *  the finished picture without its canvas, in pixels. */
export function printOf(c: Choice, photo: Size, paper?: Paper): Print | undefined {
  const { px, paper: sheet = c.id === 'other' ? c.sides : undefined } = SIZES.find((s) => s.id === c.id)!;
  const { inches: _i, ...unlocked } = paper ?? plain;
  const whole = fileSize(unlocked, photo);
  // In whole pixels, so of any dpi: the usual one.
  const file = fileSize(paper, photo);
  const scale = px ? px / long(file) : c.id === 'percent' ? c.percent / 100 : c.id === 'pixels' ? Math.min((c.box[0] ?? Infinity) / file.w, (c.box[1] ?? Infinity) / file.h) : null;
  if (scale !== null) return scale < 1 ? { inches: Math.max(LEAST, long(file) * scale) / 300, dpi: 300 } : undefined;
  if (!sheet) return undefined;
  const [a, b] = [Math.max(...sheet), Math.min(...sheet)];
  const inches = Math.min(a, (b * long(whole)) / Math.min(whole.w, whole.h));
  return { inches: Math.round(inches * 1e4) / 1e4, dpi: c.dpi };
}

/** The file it makes. */
export function made(print: Print | undefined, photo: Size, paper?: Paper): { px: Size; inches?: Size; dpi?: number } {
  if (!print) return { px: fileSize(paper, photo) };
  const p = { ...(paper ?? plain), ...print };
  const px = fileSize(p, photo);
  return { px, inches: { w: (px.w / long(px)) * print.inches, h: (px.h / long(px)) * print.inches }, dpi: Math.round(printDpi(p, photo)) };
}
