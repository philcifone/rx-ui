// The list scrolling under something dragged to its edge: once it has been held
// there a moment, slowly at first, then faster the longer and the deeper it is.
// For what is dragged down a list (dragrows, SmushLine), asked every frame.

const DWELL_MS = 300;
const RAMP_MS = 700;
const MAX_SPEED = 12;

/** What shows of `pane`, on screen: from `top` to `bottom` where bars of its own
 *  cover it, and never under a phone's browser bar. */
export function showing(pane: HTMLElement, top?: number, bottom?: number): { top: number; bottom: number } {
  const r = pane.getBoundingClientRect();
  const vv = window.visualViewport;
  return {
    top: Math.max(top ?? r.top, vv?.offsetTop ?? 0),
    bottom: Math.min(bottom ?? r.bottom, vv ? vv.offsetTop + vv.height : window.innerHeight),
  };
}

export class EdgeScroll {
  private since = 0;
  /** Whether it scrolled when last asked. */
  moving = false;

  /** It is no longer at an edge: the wait starts over. */
  reset() {
    this.since = 0;
    this.moving = false;
  }

  /**
   * Scroll `pane` if `y`, on screen, is at the edge of what shows of it (see
   * `showing`). `down` false stops it going further down.
   */
  step(pane: HTMLElement, y: number, { top, bottom, down = true }: { top?: number; bottom?: number; down?: boolean } = {}) {
    const { top: from, bottom: to } = showing(pane, top, bottom);
    const band = Math.min(72, (to - from) * 0.15);
    const depth = y > to - band ? y - (to - band) : y < from + band ? y - (from + band) : 0;
    if (!depth || (depth > 0 && !down)) return this.reset();
    const now = performance.now();
    if (!this.since) this.since = now;
    const t = now - this.since - DWELL_MS;
    if (t <= 0) return;
    const speed = MAX_SPEED * Math.min(1, t / RAMP_MS) * Math.min(1, Math.abs(depth) / band);
    const was = pane.scrollTop;
    pane.scrollTop += Math.sign(depth) * Math.max(1, Math.round(speed));
    this.moving = pane.scrollTop !== was;
  }
}
