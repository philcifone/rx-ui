// A row that scrolls sideways moves under a finger or a trackpad, but a plain
// mouse has no way to reach what is past its ends. So near an end the row
// moves by itself, faster the nearer the mouse is to the edge, and stops at the
// middle, where every button holds still to be clicked. It waits a moment
// first and starts slowly: a mouse comes into the row across an end, at its very
// edge, and must not have the buttons jump away under it. A mouse's wheel moves
// it too.

/** How far in from an end the row starts to move, in px; at most a third of it. */
const ZONE = 56;
/** The fastest it goes, at the very edge, in px a second. */
const FASTEST = 360;
/** How long the mouse is at an end before the row starts to move, in ms, and
 *  how long it then takes to come up to speed. */
const HOLD_MS = 300;
const RAMP_MS = 600;

/** How fast a row `width` wide moves with the mouse `x` in from its left:
 *  px a second, below 0 to show more of its left. */
export function hoverSpeed(x: number, width: number): number {
  const zone = Math.min(ZONE, width / 3);
  const near = (d: number) => Math.min(1, Math.max(0, 1 - d / zone));
  const v = near(width - x) - near(x);
  // Squared: slow at first, for a mouse only a little way in.
  return Math.sign(v) * v * v * FASTEST;
}

/** How much of that speed the row has once the mouse has been at an end for
 *  `ms`: none at first, then more and more, up to 1. */
export function hoverRamp(ms: number): number {
  const t = Math.min(1, Math.max(0, (ms - HOLD_MS) / RAMP_MS));
  return t * t * (3 - 2 * t);
}

/** An attachment: the row moves under a mouse near its ends, or by its wheel. */
export function hoverScroll(row: HTMLElement): () => void {
  let x: number | null = null;
  let frame = 0;
  let last = 0;
  /** What is left over of a pixel: a browser may round scrollLeft. */
  let rest = 0;
  /** The end the mouse is at (-1 left, 1 right, 0 neither), and since when. */
  let end = 0;
  let since = 0;

  function step(now: number) {
    frame = 0;
    if (x === null) return;
    const r = row.getBoundingClientRect();
    const v = hoverSpeed(x - r.left, r.width);
    if (Math.sign(v) !== end) {
      end = Math.sign(v);
      since = now;
      rest = 0;
    }
    // A frame's time can be before the event's that asked for it: never back.
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    const by = v * hoverRamp(now - since) * dt + rest;
    const whole = Math.trunc(by);
    rest = by - whole;
    if (whole) row.scrollLeft += whole;
    if (v) frame = requestAnimationFrame(step);
  }
  function move(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX;
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  }
  function leave() {
    x = null;
    end = 0;
  }
  function wheel(e: WheelEvent) {
    // A trackpad's own sideways scroll already works.
    if (Math.abs(e.deltaX) >= Math.abs(e.deltaY) || row.scrollWidth <= row.clientWidth) return;
    e.preventDefault();
    // Down goes on through the row, whichever way it runs.
    const on = getComputedStyle(row).flexDirection === 'row-reverse' ? -1 : 1;
    row.scrollLeft += on * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 24 : e.deltaY);
  }
  row.addEventListener('pointermove', move);
  row.addEventListener('pointerleave', leave);
  row.addEventListener('wheel', wheel, { passive: false });
  return () => {
    cancelAnimationFrame(frame);
    row.removeEventListener('pointermove', move);
    row.removeEventListener('pointerleave', leave);
    row.removeEventListener('wheel', wheel);
  };
}
