// What Collage's tools (CollageCard, CollageStage) need of an app, beside what
// the mask tools do (maskhost.ts): its store has these members, and is passed
// as it is. The tools show what is here and ask for changes; the app keeps the
// setlist and its history, and makes the pictures.

import type { Cutout } from './collage';
import type { Placed } from './lists';
import type { Start } from './mask';

/** Cutting pieces out of the photo, or moving their copies about on it. */
export type CollageMode = 'cut' | 'move';

/** One of the step's pieces. */
export interface PieceShown {
  /** Its number in the setlist's table: what a copy in the pile names. */
  n: number;
  center: [number, number];
  /** The piece as a picture; null while it is made, 'empty' when its outline
   *  covers nothing. */
  cut: Cutout | 'empty' | null;
}

export interface CollageHost {
  /** The Collage step being worked on, and how; null for none. It may go at
   *  any time (an undo). */
  readonly collage: { id: string; mode: CollageMode } | null;
  /** The step the pieces and the pile are of: the one being worked on, or one
   *  whose card is open. With their pictures ready by then, the card shows them
   *  before a key is pressed, and either mode starts at once. */
  readonly collageCard: string | null;
  /** Its pieces, in the order they were cut. */
  readonly collagePieces: PieceShown[];
  /** Their copies in the order they lie, the last on top. */
  readonly pile: Placed[];
  /** Whether step `id` has a piece with anything drawn in it: one to move. */
  hasPieces(id: string): boolean;

  startCollage(id: string, mode: CollageMode): void;
  /** Done with the mode, whichever it is: neither is on then. */
  stopCollage(): void;

  /** Cutting: the piece whose mask is being drawn, by its place in `collagePieces`. */
  readonly activePiece: number | null;
  pickPiece(i: number): void;
  /** A new piece, of one part, or of the mask parts copied last. */
  cutPiece(start: Start): void;
  pastePiece(): void;

  /** Moving: the copy in hand; it may be past the end of the pile. */
  activeCopy: number | null;
  /** Every change is a new pile; `commit` false while a finger is down. A
   *  piece without a copy left goes. */
  setPile(pile: Placed[], commit?: boolean): void;
  /**
   * A finger has hold of copy `i`, or (null) let go. From the first the app
   * shows the picture without it, and the stage draws the cutout in its
   * place. `held` stays until a picture with the copy where it was put has
   * come, so it never blinks.
   */
  holdCopy(i: number | null): void;
  readonly held: number | null;
}
