// What Collage's tools (CollageStage, CollageScreen) need of an app: its
// store has these members, and is passed as it is. The tools show what is
// here and ask for changes; the app keeps the setlist and its history, and
// makes the pictures.

import type { Cutout } from './collage';
import type { CopyOf } from './lists';

export interface CollageHost {
  /** The Collage step whose copies are being placed, or null. It may go at
   *  any time (an undo). */
  readonly placing: string | null;
  /** Its piece: the center, and the copies in the order they lie. */
  readonly piece: { center: [number, number]; copy?: CopyOf[] } | null;
  /** The piece as a picture; null while it is being made, 'empty' when its
   *  outline covers nothing. */
  readonly cutout: Cutout | 'empty' | null;
  /** The copy in hand; it may be past the end of the list. */
  activeCopy: number | null;
  /** Every change is a new list; `commit` false while a finger is down. */
  setCopies(id: string, copies: CopyOf[], commit?: boolean): void;
  /**
   * A finger has hold of copy `n`, or (null) let go. From the first the app
   * shows the picture without it, and the stage draws the cutout in its
   * place. `held` stays until a picture with the copy where it was put has
   * come, so it never blinks.
   */
  holdCopy(n: number | null): void;
  readonly held: number | null;
  /** The Cutout key: back to the outline, in the mask tools. */
  editOutline(id: string): void;
  stopPlacing(): void;
}
