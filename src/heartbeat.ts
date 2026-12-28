// The heart monitor in the list's title bar (`ListBar`, `beat`): where its beats
// fall along the line, and when the mark glows with them.

/** One beat's room along the line, and its spike in it, in pixels. */
export const BEAT = 64;
const SPIKE = 22;
/** The gap ahead of what a sweep draws, and how long a sweep takes. */
export const GAP = 10;
export const SWEEP_MS = 1700;
/** Glows no closer than this: on a long line only every second or third spike
 *  gets one, so the mark never flashes. */
const APART_MS = 600;
/** Nor before this, so the first has time to rise. */
const RISE_MS = 250;

/** Where a sweep's beats fall: not where the last ones were, as on a monitor, and
 *  always with a flat bit of line first. */
export const shift = (sweep: number): number => [0, 14, 5, 18][sweep % 4];

/** When a sweep draws the spikes the mark glows with, in ms from its start. */
export function glows(width: number, sweep: number): number[] {
  const out: number[] = [];
  for (let x = shift(sweep) + SPIKE; x < width; x += BEAT) {
    const at = ((x + GAP) / (width + GAP)) * SWEEP_MS;
    if (at >= (out.length ? out[out.length - 1] + APART_MS : RISE_MS)) out.push(at);
  }
  return out;
}

/** The mark's light over one sweep: up at each of those, out between them, and
 *  out at both ends, so the sweeps join. */
export function glowFrames(width: number, sweep: number): Keyframe[] {
  const at = glows(width, sweep).map((ms) => ms / SWEEP_MS);
  const frames: Keyframe[] = [{ offset: 0, opacity: 0 }];
  at.forEach((offset, i) => {
    if (i) frames.push({ offset: (at[i - 1] + offset) / 2, opacity: 0 });
    frames.push({ offset, opacity: 1 });
  });
  frames.push({ offset: 1, opacity: 0 });
  return frames.map((f) => ({ ...f, easing: 'ease-in-out' }));
}
