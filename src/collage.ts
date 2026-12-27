// The math of a piece's copies (Collage): where a point of the original lands
// in a copy, and what a drag, a corner, the turning handle or two fingers make
// of one. As the engine places them (glitchrx-core's collage.rs): flipped,
// then scaled, then turned about the piece's center, then moved.
//
// Copies are kept in shares of the photo; angles and sizes only make sense in
// pixels, so everything here is given the photo's size on the screen.

import type { CollageHost } from './collagehost';
import type { CopyOf, Placed } from './lists';
import { roundCoord } from './mask';
import type { Pt } from './shapes';

export interface Size {
  w: number;
  h: number;
}
/** The piece as a picture with transparency, and where it lies, in shares of
 *  the photo. It may be part of the piece only (cut by a crop). */
export interface Cutout {
  url: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How small and how large a copy may be (the engine's limits). */
export const SCALE_MIN = 0.05;
export const SCALE_MAX = 20;
/** The most copies of one piece. */
export const MAX_COPIES = 200;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** An angle within half a turn either way, caught at every quarter turn. */
export function niceTurn(deg: number): number {
  const a = ((((deg + 180) % 360) + 360) % 360) - 180;
  const quarter = Math.round(a / 90) * 90;
  if (Math.abs(a - quarter) >= 2.5) return a;
  return quarter === -180 ? 180 : quarter + 0; // not -0
}

/** A copy as the setlist keeps it: rounded, without what is as usual. */
export function tidyCopy(c: CopyOf): CopyOf {
  const scale = Math.round(clamp(c.scale ?? 1, SCALE_MIN, SCALE_MAX) * 10000) / 10000;
  const angle = Math.round((c.angle ?? 0) * 100) / 100;
  return {
    offset: [roundCoord(c.offset[0]), roundCoord(c.offset[1])],
    ...(scale === 1 ? {} : { scale }),
    ...(angle === 0 ? {} : { angle }),
    ...(c.flip ? { flip: true } : {}),
  };
}

/** The piece's center in copy `c`, on the screen. */
export const middleOf = (c: CopyOf, center: Pt, s: Size): Pt => [(center[0] + c.offset[0]) * s.w, (center[1] + c.offset[1]) * s.h];

/** Where a point of the original (a share of the photo) lands in copy `c`. */
export function outOf(c: CopyOf, center: Pt, p: Pt, s: Size): Pt {
  const [mx, my] = middleOf(c, center, s);
  const k = c.scale ?? 1;
  const a = ((c.angle ?? 0) * Math.PI) / 180;
  const u = (p[0] - center[0]) * s.w * (c.flip ? -k : k);
  const v = (p[1] - center[1]) * s.h * k;
  return [mx + u * Math.cos(a) - v * Math.sin(a), my + u * Math.sin(a) + v * Math.cos(a)];
}

/** And back: the point of the original that shows at `q` on the screen. */
export function into(c: CopyOf, center: Pt, q: Pt, s: Size): Pt {
  const [mx, my] = middleOf(c, center, s);
  const k = c.scale ?? 1;
  const a = ((c.angle ?? 0) * Math.PI) / 180;
  const [dx, dy] = [q[0] - mx, q[1] - my];
  const u = (dx * Math.cos(a) + dy * Math.sin(a)) / k;
  const v = (-dx * Math.sin(a) + dy * Math.cos(a)) / k;
  return [center[0] + (c.flip ? -u : u) / s.w, center[1] + v / s.h];
}

/** The CSS transform that takes the original's picture onto copy `c`; its
 *  origin is the piece's center. */
export function transformOf(c: CopyOf, s: Size): string {
  const k = c.scale ?? 1;
  return `translate(${c.offset[0] * s.w}px, ${c.offset[1] * s.h}px) rotate(${c.angle ?? 0}deg) scale(${c.flip ? -k : k}, ${k})`;
}

export interface FrameOf {
  /** Its corners, round from the top left of the original. */
  corners: Pt[];
  mid: Pt;
  /** The turning handle, and where its line leaves the frame. */
  turn: Pt;
  from: Pt;
}

/** How far the turning handle stands off the frame. */
const TURN_GAP = 34;

/** Copy `c`'s frame. The turning handle stands off the top, or off the foot
 *  where the top has no room within `room` (the stage, from the photo's
 *  corner). */
export function frameOf(c: CopyOf, center: Pt, box: Omit<Cutout, 'url'>, s: Size, room: { x: number; y: number; w: number; h: number }): FrameOf {
  const at = (x: number, y: number) => outOf(c, center, [x, y], s);
  const corners = [at(box.x, box.y), at(box.x + box.w, box.y), at(box.x + box.w, box.y + box.h), at(box.x, box.y + box.h)];
  const between = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const mid = between(corners[0], corners[2]);
  const off = (from: Pt): { from: Pt; turn: Pt } => {
    const d = Math.hypot(from[0] - mid[0], from[1] - mid[1]) || 1;
    return { from, turn: [from[0] + ((from[0] - mid[0]) / d) * TURN_GAP, from[1] + ((from[1] - mid[1]) / d) * TURN_GAP] };
  };
  const fits = ([x, y]: Pt) => x > room.x + 10 && y > room.y + 10 && x < room.x + room.w - 10 && y < room.y + room.h - 10;
  const top = off(between(corners[0], corners[1]));
  const foot = off(between(corners[2], corners[3]));
  return { corners, mid, ...(fits(top.turn) || !fits(foot.turn) ? top : foot) };
}

/** Moved by a drag of (`dx`, `dy`) on the screen. Its center stays on the
 *  photo, so it can always be reached again. */
export function moved(c: CopyOf, center: Pt, dx: number, dy: number, s: Size): CopyOf {
  const put = (i: 0 | 1, d: number) => clamp(center[i] + c.offset[i] + d, 0, 1) - center[i];
  return { ...c, offset: [put(0, dx / s.w), put(1, dy / s.h)] };
}

/** Sized by a corner dragged from `from` to `to`, about its center. */
export function sized(c: CopyOf, mid: Pt, from: Pt, to: Pt): CopyOf {
  const far = (p: Pt) => Math.hypot(p[0] - mid[0], p[1] - mid[1]);
  return { ...c, scale: clamp(((c.scale ?? 1) * far(to)) / Math.max(1, far(from)), SCALE_MIN, SCALE_MAX) };
}

/** Turned by its handle dragged from `from` to `to`. */
export function turned(c: CopyOf, mid: Pt, from: Pt, to: Pt): CopyOf {
  const at = (p: Pt) => (Math.atan2(p[1] - mid[1], p[0] - mid[0]) * 180) / Math.PI;
  return { ...c, angle: niceTurn((c.angle ?? 0) + at(to) - at(from)) };
}

/** Moved, sized and turned at once, by two fingers. */
export function pinched(c: CopyOf, center: Pt, was: [Pt, Pt], now: [Pt, Pt], s: Size): CopyOf {
  const span = ([a, b]: [Pt, Pt]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const lean = ([a, b]: [Pt, Pt]) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  const mid = ([a, b]: [Pt, Pt]): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const [m0, m1] = [mid(was), mid(now)];
  const grown = {
    ...c,
    scale: clamp(((c.scale ?? 1) * span(now)) / Math.max(1, span(was)), SCALE_MIN, SCALE_MAX),
    angle: niceTurn((c.angle ?? 0) + lean(now) - lean(was)),
  };
  return moved(grown, center, m1[0] - m0[0], m1[1] - m0[1], s);
}

/** Another copy like `c`, a little to the side, toward the room. */
export function beside(c: CopyOf, center: Pt): CopyOf {
  const put = (i: 0 | 1, d: number) => clamp(center[i] + c.offset[i] + d, 0, 1) - center[i];
  return tidyCopy({ ...c, offset: [put(0, center[0] + c.offset[0] > 0.5 ? -0.1 : 0.1), put(1, 0.03)] });
}

/** Copy `c` when what copies turn about goes from `center` to `to` (its
 *  outline changed): it stays exactly where it lies. */
export function recentered(c: CopyOf, center: Pt, to: Pt, s: Size): CopyOf {
  const [x, y] = outOf(c, center, to, s);
  return { ...c, offset: [x / s.w - to[0], y / s.h - to[1]] };
}

// -- Changes to an app's pile of copies ----------------------------------------

/** The pile as it is, apart from the app's own. */
export const plainPile = (host: CollageHost): Placed[] => host.pile.map((c) => ({ ...c, offset: [c.offset[0], c.offset[1]] }));

/** How many copies of its piece there are, copy `i` included. */
const countOf = (pile: Placed[], i: number) => pile.filter((c) => c.piece === pile[i].piece).length;

/** Whether another copy of what is in hand may be made. */
export const canAdd = (host: CollageHost): boolean => {
  const i = host.activeCopy;
  return i !== null && !!host.pile[i] && countOf(host.pile, i) < MAX_COPIES;
};

/** Another copy of the one in hand, beside it and on top, and in hand then. */
export function addCopy(host: CollageHost): void {
  const pile = plainPile(host);
  const from = host.activeCopy === null ? undefined : pile[host.activeCopy];
  const of = host.collagePieces.find((p) => p.n === from?.piece);
  if (!from || !of || !canAdd(host)) return;
  host.setPile([...pile, { ...beside(from, of.center), piece: from.piece }]);
  host.activeCopy = pile.length;
}

/** Remove the copy in hand; the one under it is in hand then. */
export function removeCopy(host: CollageHost): void {
  const i = host.activeCopy;
  const pile = plainPile(host);
  if (i === null || !pile[i]) return;
  host.setPile(pile.filter((_, k) => k !== i));
  host.activeCopy = pile.length > 1 ? Math.max(0, i - 1) : null;
}

/** The copy in hand, left to right. */
export function flipCopy(host: CollageHost): void {
  const i = host.activeCopy;
  if (i !== null) host.setPile(plainPile(host).map((c, k) => (k === i ? { ...tidyCopy({ ...c, flip: !c.flip }), piece: c.piece } : c)));
}

/** Copy `from` goes to place `to` in the pile (the last is on top), in hand. */
export function moveCopy(host: CollageHost, from: number, to: number): void {
  const pile = plainPile(host);
  if (!pile[from] || !pile[to]) return;
  if (from !== to) {
    pile.splice(to, 0, ...pile.splice(from, 1));
    host.setPile(pile);
  }
  host.activeCopy = to;
}

/** What a piece covers, small: for telling a tap on it from one beside it,
 *  and for its outline. */
export class Cover {
  constructor(
    readonly alpha: Uint8ClampedArray | Uint8Array,
    readonly w: number,
    readonly h: number,
    readonly box: Omit<Cutout, 'url'>,
  ) {}

  /** Whether a finger at `p` (a share of the photo) is on it, or within `slop`
   *  pixels of it on a photo of size `s`. Its specks do not count. */
  covers(p: Pt, slop: number, s: Size): boolean {
    const D = 0.7;
    const round = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [D, D], [-D, D], [D, -D], [-D, -D]];
    return round.some(([dx, dy]) => {
      const x = Math.floor(((p[0] + (dx * slop) / s.w - this.box.x) / this.box.w) * this.w);
      const y = Math.floor(((p[1] + (dy * slop) / s.h - this.box.y) / this.box.h) * this.h);
      return x >= 0 && y >= 0 && x < this.w && y < this.h && this.grip[y * this.w + x] > 0;
    });
  }

  private held: Uint8Array | null = null;
  /** What a finger can take hold of: all of it but the specks, the parts under
   *  a twentieth of the largest. A cut by color has them all over the photo,
   *  where they would take touches meant for something else. */
  private get grip(): Uint8Array {
    return (this.held ??= this.withoutSpecks());
  }

  private withoutSpecks(): Uint8Array {
    const { w, h, alpha } = this;
    const out = new Uint8Array(w * h);
    // 1 is covered and not yet in a part.
    for (let i = 0; i < out.length; i++) out[i] = alpha[i] > 60 ? 1 : 0;
    const parts: number[][] = [];
    for (let start = 0; start < out.length; start++) {
      if (!out[start]) continue;
      // Fill it from here, corners touching too; `part` grows as it is walked.
      const part = [start];
      out[start] = 0;
      for (const at of part) {
        const [x, y] = [at % w, Math.floor(at / w)];
        for (let ny = Math.max(0, y - 1); ny <= Math.min(h - 1, y + 1); ny++)
          for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) {
            const next = ny * w + nx;
            if (!out[next]) continue;
            out[next] = 0;
            part.push(next);
          }
      }
      parts.push(part);
    }
    const least = parts.reduce((most, p) => Math.max(most, p.length), 0) / 20;
    for (const part of parts) if (part.length >= least) for (const at of part) out[at] = 1;
    return out;
  }

  private line: string | null = null;
  /** Its outline as an SVG path, in shares of its box. */
  get outline(): string {
    return (this.line ??= this.walk());
  }

  /** Walk round what is at least half covered (marching squares). */
  private walk(): string {
    const [w, h] = [this.w + 2, this.h + 2];
    const on = (x: number, y: number) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && this.alpha[(y - 1) * this.w + x - 1] > 127;
    const next = new Map<number, number[]>();
    // Sides of a cell, as points on a grid twice as fine.
    const side = (x: number, y: number, s: string) => {
      const [dx, dy] = s === 'T' ? [1, 0] : s === 'B' ? [1, 2] : s === 'L' ? [0, 1] : [2, 1];
      return (y * 2 + dy) * (2 * w + 1) + x * 2 + dx;
    };
    for (let y = 0; y < h - 1; y++)
      for (let x = 0; x < w - 1; x++) {
        const cell = (on(x, y) ? 8 : 0) + (on(x + 1, y) ? 4 : 0) + (on(x + 1, y + 1) ? 2 : 0) + (on(x, y + 1) ? 1 : 0);
        for (const e of SIDES[cell] ?? []) {
          const a = side(x, y, e[0]);
          next.set(a, [...(next.get(a) ?? []), side(x, y, e[1])]);
        }
      }
    let d = '';
    for (const start of [...next.keys()]) {
      const line: Pt[] = [];
      for (let at = start, to: number | undefined; (to = next.get(at)?.pop()) !== undefined; at = to)
        line.push([(((to % (2 * w + 1)) / 2 - 0.5) / this.w), ((Math.floor(to / (2 * w + 1)) / 2 - 0.5) / this.h)]);
      if (line.length > 5) d += `M${line.map((p) => p.map((v) => v.toFixed(4)).join(' ')).join('L')}Z`;
    }
    return d;
  }
}
/** For each of a cell's 16 ways to be covered, the sides its edge joins. */
const SIDES: Record<number, string[]> = {
  1: ['LB'], 2: ['BR'], 3: ['LR'], 4: ['RT'], 5: ['RT', 'LB'], 6: ['BT'], 7: ['LT'],
  8: ['TL'], 9: ['TB'], 10: ['TL', 'BR'], 11: ['TR'], 12: ['RL'], 13: ['RB'], 14: ['BL'],
};
