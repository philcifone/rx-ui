// Slider scales for parameters with very different ranges.
//
// `hits` runs 0..10000 and `delay` 1..16M, but the interesting values sit
// near the bottom. A linear slider would put all of them in the first
// pixel. Wide ranges therefore use a logarithmic scale: each slider step
// multiplies the value instead of adding to it. Ranges that cross zero
// (`shift by`, -16M..16M) use a *signed* log scale, mirrored around the
// middle of the slider, so small shifts either way are easy to reach.

export const SLIDER_STEPS = 1000;

export interface SliderScale {
  /** Slider position (0..SLIDER_STEPS) for a value. */
  toSlider(v: number): number;
  /** Value for a slider position. */
  fromSlider(t: number): number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Round to whole numbers (ints) or two decimals (floats). */
function rounder(isInt: boolean): (v: number) => number {
  return isInt ? Math.round : (v) => Math.round(v * 100) / 100;
}

export function sliderScale(min: number, max: number, isInt: boolean): SliderScale {
  const round = rounder(isInt);
  const span = max - min;
  // Tone values (0..255) and degrees (-180..180) read linearly: every
  // step means the same at both ends, and the snap onto a default near an
  // end does not swallow the first few values.
  const linear = isInt ? span <= 360 : span <= 10;

  if (linear) {
    return {
      toSlider: (v) => clamp(((v - min) / span) * SLIDER_STEPS, 0, SLIDER_STEPS),
      fromSlider: (t) => clamp(round(min + (t / SLIDER_STEPS) * span), min, max),
    };
  }

  if (min < 0 && max > 0) {
    // Signed log: the middle of the slider is 0.
    const half = SLIDER_STEPS / 2;
    const reach = Math.log1p(Math.max(-min, max));
    return {
      toSlider: (v) => {
        const u = Math.log1p(Math.abs(v)) / reach;
        return clamp(half + Math.sign(v) * u * half, 0, SLIDER_STEPS);
      },
      fromSlider: (t) => {
        const u = (t - half) / half;
        const v = Math.sign(u) * Math.expm1(Math.abs(u) * reach);
        return clamp(round(v), min, max);
      },
    };
  }

  // One-sided log, offset so `min` maps to the left end.
  const reach = Math.log1p(span);
  return {
    toSlider: (v) => clamp((Math.log1p(v - min) / reach) * SLIDER_STEPS, 0, SLIDER_STEPS),
    fromSlider: (t) => clamp(round(min + Math.expm1((t / SLIDER_STEPS) * reach)), min, max),
  };
}

/** Round to a precision that suits the magnitude: 0.33, 2.5, 12. */
const magnitudeRound = (v: number) =>
  v >= 10 ? Math.round(v) : v >= 1 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100;

/**
 * Log scale for sizes in rows, 0.01 .. 64 rows. A fraction of a row is a
 * sideways offset (a third of the width), whole rows move things down, so
 * both ends matter and a log scale gives each about half the slider.
 */
export const rowsScale: SliderScale = (() => {
  const lo = Math.log(0.01);
  const hi = Math.log(64);
  return {
    toSlider: (v) => clamp(((Math.log(Math.max(v, 0.01)) - lo) / (hi - lo)) * SLIDER_STEPS, 0, SLIDER_STEPS),
    fromSlider: (t) => clamp(magnitudeRound(Math.exp(lo + (t / SLIDER_STEPS) * (hi - lo))), 0.01, 64),
  };
})();

/** Log scale for percentages, 0.01% .. 100%, used by size parameters. */
export const percentScale: SliderScale = (() => {
  const lo = Math.log(0.01);
  const hi = Math.log(100);
  const round = magnitudeRound;
  return {
    toSlider: (v) => clamp(((Math.log(Math.max(v, 0.01)) - lo) / (hi - lo)) * SLIDER_STEPS, 0, SLIDER_STEPS),
    fromSlider: (t) => clamp(round(Math.exp(lo + (t / SLIDER_STEPS) * (hi - lo))), 0.01, 100),
  };
})();

/**
 * Log scale for sizes in whole pixels, 1 .. 2000 px, used by the filters'
 * sizes (D-71): the detail people tune sits at a few pixels, but a soft
 * low-pass can want hundreds.
 */
export const pxScale: SliderScale = (() => {
  const lo = Math.log(1);
  const hi = Math.log(2000);
  return {
    toSlider: (v) => clamp(((Math.log(Math.max(v, 1)) - lo) / (hi - lo)) * SLIDER_STEPS, 0, SLIDER_STEPS),
    fromSlider: (t) => clamp(Math.round(Math.exp(lo + (t / SLIDER_STEPS) * (hi - lo))), 1, 2000),
  };
})();

/**
 * The position an arrow key goes to from `pos`: the next one that gives another
 * value (`at`), `times` over, or the end of the slider.
 */
export function nudge(pos: number, dir: number, times: number, max: number, at: (pos: number) => unknown = Math.round): number {
  let p = clamp(Math.round(pos), 0, max);
  let last = at(pos);
  for (let i = 0; i < times; i++) {
    do p += dir;
    while (p > 0 && p < max && at(p) === last);
    if (p <= 0 || p >= max) return clamp(p, 0, max);
    last = at(p);
  }
  return p;
}

/**
 * The slider under the mouse, which the left and right keys move wherever the
 * focus is (up and down scroll the page), but for a box being typed in. One
 * listener for them all, only while there is one. It takes the key before the
 * page does (the capture phase); an app that listens there too asks `active`
 * first.
 */
export const underMouse = (() => {
  type Key = (e: KeyboardEvent) => void;
  let now: { el: Element; key: Key; settle: () => void } | null = null;
  const sideways = (e: KeyboardEvent) => e.key === 'ArrowLeft' || e.key === 'ArrowRight';
  const typing = (t: EventTarget | null) =>
    t instanceof HTMLElement && (t.isContentEditable || t.matches('textarea, select, input:not([type="range"], [type="checkbox"], [type="radio"])'));
  const takes = (e: KeyboardEvent) => !!now && sideways(e) && !typing(e.target);
  const down = (e: KeyboardEvent) => {
    if (!takes(e)) return;
    now!.key(e);
    if (e.defaultPrevented) e.stopPropagation();
  };
  const up = (e: KeyboardEvent) => {
    if (sideways(e)) now?.settle();
  };
  const listen = (on: boolean) => {
    const f = on ? 'addEventListener' : 'removeEventListener';
    window[f]('keydown', down as EventListener, true);
    window[f]('keyup', up as EventListener, true);
  };
  return {
    set(el: Element, key: Key, settle: () => void) {
      if (now) now.settle();
      else listen(true);
      now = { el, key, settle };
    },
    clear(el: Element) {
      if (now?.el !== el) return;
      now.settle();
      now = null;
      listen(false);
    },
    /** Whether a slider under the mouse takes this key. */
    active: takes,
  };
})();
