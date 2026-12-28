// Dragging a row over the edge of a group, into it or out: held there a moment
// first. The last place in a group and the first under it are a few pixels apart,
// and at the foot of a phone's list it is scrolling too: without this the row
// jumps between them. Well past the edge it crosses at once.
//
// For dragrows.ts and the canvas's list (CanvasTray), asked every frame.

/** How long it is held past the edge. */
export const CROSS_MS = 220;
/** And when the list scrolled there under a still finger: time to see it, and to let
 *  go in the last place. */
export const SCROLLED_MS = 700;
/** This far past it, in pixels, there is nothing to wait for. */
export const CROSS_PX = 44;

export class CrossWait {
  private want: string | null = null;
  private since = 0;
  private wait = CROSS_MS;

  /** Not over an edge: the wait starts over. */
  reset() {
    this.want = null;
  }

  /** Whether the row may go to `want` now, `past` pixels beyond the edge.
   *  `scrolled`: the list was scrolling as it got there. */
  may(want: string, past: number, scrolled = false, now = performance.now()): boolean {
    if (want !== this.want) {
      this.want = want;
      this.since = now;
      this.wait = scrolled ? SCROLLED_MS : CROSS_MS;
    }
    if (past < CROSS_PX && now - this.since < this.wait) return false;
    this.reset();
    return true;
  }
}
