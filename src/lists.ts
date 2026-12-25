// A setlist's named masks and pieces: tables that steps and mask parts point
// into by number, from 1, as they do into its groups. A piece is an outline
// (one of the masks) and where its copies go: what a Collage step draws.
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
  /** In the order they lie, the last on top. */
  copy?: CopyOf[];
}

/** The tables steps and mask parts name by number. */
export interface Lists {
  masks?: ListedMask[];
  pieces?: Piece[];
}

/** What names them: a step, or a group (which has only a mask). */
export interface Naming {
  mask?: Mask;
  piece?: number;
}

/** The lists, without the empty ones. */
export function listsOf(r: Lists | null | undefined): Lists {
  return {
    ...(r?.masks?.length ? { masks: r.masks } : {}),
    ...(r?.pieces?.length ? { pieces: r.pieces } : {}),
  };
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
    ...(s.piece ? { piece: piece(s.piece) } : {}),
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

/** A new piece with an empty outline of its own, and its number. */
export function addPiece(l: Lists, name: string): { lists: Lists; piece: number } {
  const masks = [...(l.masks ?? []), { name: freeName(name, l.masks), op: [] }];
  const pieces: Piece[] = [...(l.pieces ?? []), { mask: masks.length, center: [0.5, 0.5] }];
  return { lists: { masks, pieces }, piece: pieces.length };
}

/** Piece `n` again, on the same outline, for a duplicated step. */
export function copyPiece(l: Lists, n: number): { lists: Lists; piece: number } {
  const from = l.pieces?.[n - 1];
  if (!from) return { lists: l, piece: n };
  const pieces = [...l.pieces!, JSON.parse(JSON.stringify(from)) as Piece];
  return { lists: { ...l, pieces }, piece: pieces.length };
}

/**
 * Take out the pieces nothing names: no step or group in `users` (those
 * switched off and a smush's kept ones included), nor a named mask. An
 * outline stays in the list of masks, where any step may use it, unless
 * nothing was ever drawn in it. Gives back what `users` become.
 */
export function dropUnused<T extends Naming>(l: Lists, users: T[]): { lists: Lists; users: T[] } {
  const masks = l.masks ?? [];
  const pieces = l.pieces ?? [];
  const ops = [...users.map((u) => u.mask), ...masks].flatMap((m) => m?.op ?? []);
  const named = new Set([
    ...users.flatMap((u) => (u.piece ? [u.piece] : [])),
    ...ops.flatMap((o) => (o.shape === 'piece' ? [o.piece] : [])),
  ]);
  const keepPiece = pieces.map((_, i) => named.has(i + 1));
  const outlines = new Set(pieces.flatMap((p, i) => (keepPiece[i] ? [p.mask] : [])));
  const inMasks = new Set(ops.flatMap((o) => (o.shape === 'mask' ? [o.mask] : [])));
  const keepMask = masks.map((m, i) => !!m.op?.length || outlines.has(i + 1) || inMasks.has(i + 1));
  if (keepPiece.every(Boolean) && keepMask.every(Boolean)) return { lists: l, users };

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
  };
}
