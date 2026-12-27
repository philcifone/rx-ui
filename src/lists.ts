// A setlist's named masks and pieces: tables that steps and mask parts point
// into by number, from 1, as they do into its groups. A piece is an outline
// (one of the masks) and where its copies go. A Collage step draws one or more
// of them, their copies in one pile.
//
// Because the numbers are places in a list, taking one out moves every number
// after it. The functions here are the only ones that change the tables, so
// nothing is left pointing at the wrong one.

import type { Mask, MaskOp } from './mask';

/** A mask with a name, which any step can use (`[[mask]]`). */
export interface ListedMask {
  name: string;
  invert?: boolean;
  op?: MaskOp[];
}

/** One copy of a piece: flipped, then scaled, then turned about the piece's
 *  center, then moved (`[[piece.copy]]`). */
export interface CopyOf {
  /** How far from the original, as shares of the photo's width and height. */
  offset: [number, number];
  scale?: number;
  /** Degrees clockwise. */
  angle?: number;
  /** Left to right. */
  flip?: boolean;
}

/** A piece of the photo and its copies (`[[piece]]`). */
export interface Piece {
  /** Its outline: a named mask, counted from 1. */
  mask: number;
  /** What its copies turn and grow about, as shares of the photo. */
  center: [number, number];
  /** In the order they lie, the last on top (a step's `order` aside). */
  copy?: CopyOf[];
}

/** A copy in a step's pile, and the piece it is of, by number. */
export interface Placed extends CopyOf {
  piece: number;
}

/** The tables steps and mask parts name by number. */
export interface Lists {
  masks?: ListedMask[];
  pieces?: Piece[];
}

/** What names them: a step, or a group (which has only a mask). */
export interface Naming {
  mask?: Mask;
  /** A Collage step's pieces, by number. */
  pieces?: number[];
  /** How their copies lie, the last on top: a piece's number, and which of its
   *  copies, from 1. Left out, piece by piece; a copy it does not name lies on
   *  top. */
  order?: [number, number][];
}

/** The lists, without the empty ones. */
export function listsOf(r: Lists | null | undefined): Lists {
  return {
    ...(r?.masks?.length ? { masks: r.masks } : {}),
    ...(r?.pieces?.length ? { pieces: r.pieces } : {}),
  };
}

/** What an app saves beside its lists, as `lists_version`: the setlist version
 *  whose rules they follow. */
export const LISTS = 17;

/** The lists an app saved for itself. Before version 17 all that a named mask
 *  reads was read from the original photo, whatever the part said. (A setlist
 *  file has its own version, and the engine sees to it.) */
export function savedLists(r: (Lists & { lists_version?: number }) | null | undefined): Lists {
  const l = listsOf(r);
  if (!l.masks || (r?.lists_version ?? 0) >= LISTS) return l;
  return { ...l, masks: l.masks.map((m) => (m.op ? { ...m, op: m.op.map(asCut) } : m)) };
}

/** What becomes of a number. */
type Renumber = (n: number) => number;

const opsWith = (ops: MaskOp[], mask: Renumber, piece: Renumber): MaskOp[] =>
  ops.map((o) => {
    if (o.shape === 'mask') return { ...o, mask: mask(o.mask) };
    if (o.shape === 'piece') return { ...o, piece: piece(o.piece) };
    return o;
  });
const maskWith = <M extends { op?: MaskOp[] }>(m: M, mask: Renumber, piece: Renumber): M =>
  m.op ? { ...m, op: opsWith(m.op, mask, piece) } : m;

/** A step or a group, naming what it named by its new number. */
function namingWith<T extends Naming>(s: T, mask: Renumber, piece: Renumber): T {
  return {
    ...s,
    ...(s.mask ? { mask: maskWith(s.mask, mask, piece) } : {}),
    ...(s.pieces ? { pieces: s.pieces.map(piece) } : {}),
    ...(s.order ? { order: s.order.map(([p, c]): [number, number] => [piece(p), c]) } : {}),
  };
}

/**
 * Add one setlist's lists after another's, for its steps to join the
 * other's: the lists together, and what to do to each step that comes.
 */
export function joinLists(into: Lists, from: Lists): { lists: Lists; moved: <T extends Naming>(s: T) => T } {
  const mask: Renumber = (n) => n + (into.masks?.length ?? 0);
  const piece: Renumber = (n) => n + (into.pieces?.length ?? 0);
  return {
    lists: listsOf({
      masks: [...(into.masks ?? []), ...(from.masks ?? []).map((m) => maskWith(m, mask, piece))],
      pieces: [...(into.pieces ?? []), ...(from.pieces ?? []).map((p) => ({ ...p, mask: mask(p.mask) }))],
    }),
    moved: (s) => namingWith(s, mask, piece),
  };
}

/** `name`, or with a number after it if a mask has it already. */
export function freeName(name: string, masks: ListedMask[] = []): string {
  const taken = new Set(masks.map((m) => m.name));
  let out = name;
  for (let n = 2; taken.has(out); n++) out = `${name} ${n}`;
  return out;
}

/** A new piece, with an outline of its own (`op`) and one copy, in its place. */
export function addPiece(l: Lists, name: string, op: MaskOp[]): { lists: Lists; piece: number } {
  const masks = [...(l.masks ?? []), { name: freeName(name, l.masks), op }];
  const pieces: Piece[] = [...(l.pieces ?? []), { mask: masks.length, center: [0.5, 0.5], copy: [{ offset: [0, 0] }] }];
  return { lists: { masks, pieces }, piece: pieces.length };
}

/** Step `s`'s pieces again, on the same outlines, for a duplicate of it. */
export function copyPieces<T extends Naming>(l: Lists, s: T): { lists: Lists; step: T } {
  const had = l.pieces ?? [];
  const mine = (s.pieces ?? []).filter((n) => had[n - 1]);
  if (!mine.length) return { lists: l, step: s };
  const pieces = [...had, ...mine.map((n) => JSON.parse(JSON.stringify(had[n - 1])) as Piece)];
  const now: Renumber = (n) => had.length + mine.indexOf(n) + 1;
  const order = s.order?.filter(([p]) => mine.includes(p)).map(([p, c]): [number, number] => [now(p), c]);
  return { lists: { ...l, pieces }, step: { ...s, pieces: mine.map(now), ...(order ? { order } : {}) } };
}

/** Step `s`'s copies as they lie, the last on top. */
export function pileOf(l: Lists, s: Naming): Placed[] {
  const all = [...new Set(s.pieces ?? [])].flatMap((n) => (l.pieces?.[n - 1]?.copy ?? []).map((c, i) => ({ c, n, i: i + 1 })));
  // Where the order puts a copy; past its end for one it does not name.
  const at = (n: number, i: number) => {
    const k = (s.order ?? []).findIndex(([p, c]) => p === n && c === i);
    return k < 0 ? Infinity : k;
  };
  const by = (a: number, b: number) => (a === b ? 0 : a - b);
  return all.sort((a, b) => by(at(a.n, a.i), at(b.n, b.i))).map(({ c, n }) => ({ ...c, piece: n }));
}

/**
 * Step `s` with the copies in `pile`, lying as they do there. A piece with no
 * copy left is the step's no more (`dropUnused` then takes it out).
 */
export function withPile(l: Lists, s: Naming, pile: Placed[]): { lists: Lists; pieces: number[]; order?: [number, number][] } {
  const mine = s.pieces ?? [];
  const copies = new Map<number, CopyOf[]>(mine.map((n) => [n, []]));
  const order: [number, number][] = [];
  for (const { piece, ...c } of pile) {
    const of = copies.get(piece);
    if (of) order.push([piece, of.push(c)]);
  }
  const pieces = mine.filter((n) => copies.get(n)!.length);
  const plain = pieces.flatMap((n) => copies.get(n)!.map((_, i) => [n, i + 1]));
  const same = order.every(([p, c], i) => p === plain[i][0] && c === plain[i][1]);
  return {
    lists: { ...l, pieces: l.pieces?.map((p, i) => (copies.get(i + 1)?.length ? { ...p, copy: copies.get(i + 1) } : p)) },
    pieces,
    ...(same ? {} : { order }),
  };
}

/**
 * Take out the pieces nothing names: no step or group in `users` (those
 * switched off and a smush's kept ones included), nor a named mask. An
 * outline stays in the list of masks, where any step may use it, unless
 * nothing was ever drawn in it. Gives back what `users` become, and the new
 * number of a mask (`number`), 0 for one that went.
 */
export function dropUnused<T extends Naming>(l: Lists, users: T[]): { lists: Lists; users: T[]; number: (mask: number) => number } {
  const masks = l.masks ?? [];
  const pieces = l.pieces ?? [];
  const ops = [...users.map((u) => u.mask), ...masks].flatMap((m) => m?.op ?? []);
  const named = new Set([
    ...users.flatMap((u) => u.pieces ?? []),
    ...ops.flatMap((o) => (o.shape === 'piece' ? [o.piece] : [])),
  ]);
  const keepPiece = pieces.map((_, i) => named.has(i + 1));
  const outlines = new Set(pieces.flatMap((p, i) => (keepPiece[i] ? [p.mask] : [])));
  const inMasks = new Set(ops.flatMap((o) => (o.shape === 'mask' ? [o.mask] : [])));
  const keepMask = masks.map((m, i) => !!m.op?.length || outlines.has(i + 1) || inMasks.has(i + 1));
  if (keepPiece.every(Boolean) && keepMask.every(Boolean)) return { lists: l, users, number: (n) => n };

  // A number less one for each taken out before it.
  const after =
    (keep: boolean[]): Renumber =>
    (n) =>
      keep.slice(0, n).filter(Boolean).length;
  const [mask, piece] = [after(keepMask), after(keepPiece)];
  return {
    lists: {
      masks: masks.filter((_, i) => keepMask[i]).map((m) => maskWith(m, mask, piece)),
      pieces: pieces.filter((_, i) => keepPiece[i]).map((p) => ({ ...p, mask: mask(p.mask) })),
    },
    users: users.map((u) => namingWith(u, mask, piece)),
    number: (n) => (keepMask[n - 1] ? mask(n) : 0),
  };
}

// -- Masks and pieces used by others -------------------------------------------

/**
 * `ops`, and every part of the named masks and pieces they use, however deep.
 * What is in a piece's outline reads the photo itself, never the picture at a
 * step, so a cut is the same wherever it is used; it says so here.
 */
export function partsIn(ops: MaskOp[], l: Lists = {}): MaskOp[] {
  const out: MaskOp[] = [];
  const seen = new Set<string>();
  const add = (list: MaskOp[], cut: boolean) => {
    for (const op of list) {
      out.push(cut ? asCut(op) : op);
      const n = maskOf(op, l);
      const within = cut || op.shape === 'piece';
      if (!n || seen.has(`${n} ${within}`)) continue;
      seen.add(`${n} ${within}`);
      add(l.masks?.[n - 1]?.op ?? [], within);
    }
  };
  add(ops, false);
  return out;
}

/** A part as a piece's outline has it. */
export const asCut = (op: MaskOp): MaskOp => (op.shape === 'brightness' || op.shape === 'color' ? { ...op, original: true } : op);

/** The named mask a part draws: its own, or its piece's outline. */
const maskOf = (op: MaskOp, l: Lists): number | undefined =>
  op.shape === 'mask' ? op.mask : op.shape === 'piece' ? l.pieces?.[op.piece - 1]?.mask : undefined;

/** Whether `ops` use mask `n`, themselves or through another. */
export const usesMask = (ops: MaskOp[], n: number, l: Lists): boolean => partsIn(ops, l).some((op) => maskOf(op, l) === n);

/** What shows mask `n`: how many of the steps and groups in `users` do,
 *  themselves, through another mask or by a piece cut out with it, and whether
 *  anything at all does (another mask may, that no step uses). */
export function useOf(n: number, users: Naming[], l: Lists): { steps: number; any: boolean } {
  const steps = usersOf(n, users, l).length;
  return { steps, any: steps > 0 || usedInside(n, l) };
}

/** Those of `users` that show mask `n`, as `useOf` counts them. */
export function usersOf<T extends Naming>(n: number, users: T[], l: Lists): T[] {
  return users.filter((u) => {
    const cut = (u.pieces ?? []).map((piece): MaskOp => ({ shape: 'piece', mode: 'add', piece }));
    return usesMask([...(u.mask?.op ?? []), ...cut], n, l);
  });
}

/** Whether a piece is cut out with mask `n`, or another mask uses it. */
const usedInside = (n: number, l: Lists): boolean => !!l.pieces?.some((p) => p.mask === n) || !!l.masks?.some((m) => usesMask(m.op ?? [], n, l));

/** Whether one step and nothing else uses mask `n`: taken off it, the mask can
 *  go too. */
export const usedOnce = (n: number, users: Naming[], l: Lists): boolean => usersOf(n, users, l).length === 1 && !usedInside(n, l);

/** The masks that can be a part of a mask: all but `within`, the one being
 *  made (0 for a step's own), and those that use it, for that would never end. */
export function usable(l: Lists, within = 0): { masks: number[]; pieces: number[] } {
  const free = (n: number) => n !== within && !(within && usesMask(l.masks?.[n - 1]?.op ?? [], within, l));
  return {
    masks: (l.masks ?? []).flatMap((m, i) => (free(i + 1) && m.op?.length ? [i + 1] : [])),
    pieces: (l.pieces ?? []).flatMap((p, i) => (free(p.mask) && l.masks?.[p.mask - 1]?.op?.length ? [i + 1] : [])),
  };
}

// -- A step's own mask and the list -----------------------------------------------

const copyOf = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** The listed mask that a mask is and nothing else, by number; 0 for none. */
export function listedAs(mask: Mask | undefined): number {
  const [op, ...more] = mask?.op ?? [];
  return op?.shape === 'mask' && !more.length && !mask?.invert && plainPart(op) ? op.mask : 0;
}

/** A part that is what it uses, untouched. */
const plainPart = (op: MaskOp) => op.mode === 'add' && !op.off && (op.opacity ?? 1) === 1 && !op.feather && !op.grow && !op.refine;

/** A step's own mask put in the list, and what the step has instead: a part that
 *  uses it. */
export function saveMask(l: Lists, mask: Mask, name = 'Mask'): { lists: Lists; mask: Mask; number: number } {
  const masks = [...(l.masks ?? []), { name: freeName(name, l.masks), ...(mask.invert ? { invert: true } : {}), op: copyOf(mask.op ?? []) }];
  return { lists: { ...l, masks }, mask: { ...(mask.off ? { off: true } : {}), op: [{ shape: 'mask', mode: 'add', mask: masks.length }] }, number: masks.length };
}

/**
 * Cut the link of part `i`, which uses a listed mask: from then on changing one
 * does not change the other. The parts of the listed mask take its place where
 * that is the same mask; otherwise (it is grown, say, or limits what is above
 * it) it gets a copy of its own in the list, whose number is given.
 */
export function unlinkMask(l: Lists, mask: Mask, i: number): { lists: Lists; mask: Mask; number?: number } {
  const ops = mask.op ?? [];
  const op = ops[i];
  const from = op?.shape === 'mask' ? l.masks?.[op.mask - 1] : undefined;
  if (!from) return { lists: l, mask };
  const parts = copyOf(from.op ?? []);
  if (parts.length && i === 0 && plainPart(op) && !mask.invert && (!from.invert || ops.length === 1)) {
    return { lists: l, mask: { ...mask, ...(from.invert ? { invert: true } : {}), op: [...parts, ...ops.slice(1)] } };
  }
  const masks = [...(l.masks ?? []), { ...copyOf(from), name: freeName(from.name, l.masks) }];
  return { lists: { ...l, masks }, mask: { ...mask, op: ops.map((o, k) => (k === i ? { ...o, mask: masks.length } as MaskOp : o)) }, number: masks.length };
}
