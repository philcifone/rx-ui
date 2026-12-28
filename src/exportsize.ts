// How large an export is made, for that file alone: whole, for the web, or for a
// print. Nothing is cropped or enlarged: the picture fits inside the size asked
// for, its canvas with it, and is never given more pixels than it has.

import { fileSize, printDpi, type Paper, type Size } from './paper';

/** What the server takes: the finished picture's longer side, and its dots per inch. */
export interface Print {
  inches: number;
  dpi: number;
}
export type SizeId = 'full' | 'web' | 'small' | '4x6' | '5x7' | '8x10' | 'other';
export const SIZES: { id: SizeId; name: string; px?: number; paper?: [number, number] }[] = [
  { id: 'full', name: 'Full size' },
  { id: 'web', name: 'Web, 2048 px', px: 2048 },
  { id: 'small', name: 'Small, 1080 px', px: 1080 },
  { id: '4x6', name: 'Print, 4x6 in', paper: [4, 6] },
  { id: '5x7', name: 'Print, 5x7 in', paper: [5, 7] },
  { id: '8x10', name: 'Print, 8x10 in', paper: [8, 10] },
  { id: 'other', name: 'Another print' },
];
export interface Choice {
  id: SizeId;
  dpi: number;
  /** Another print's sides, in inches. */
  sides: [number, number];
}
export const FULL: Choice = { id: 'full', dpi: 300, sides: [11, 14] };

const plain: Paper = { border: [0, 0, 0, 0], color: '#ffffff' };
const long = (s: Size) => Math.max(s.w, s.h);

/** The choice as the server takes it; undefined for the file as it is. `photo` is
 *  the finished picture without its canvas, in pixels. */
export function printOf(c: Choice, photo: Size, paper?: Paper): Print | undefined {
  const { px, paper: sheet = c.id === 'other' ? c.sides : undefined } = SIZES.find((s) => s.id === c.id)!;
  const { inches: _i, ...unlocked } = paper ?? plain;
  const whole = fileSize(unlocked, photo);
  // In whole pixels, so of any dpi: the usual one.
  if (px) return px < long(fileSize(paper, photo)) ? { inches: px / 300, dpi: 300 } : undefined;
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
