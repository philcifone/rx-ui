// How much of the window's foot is taken by bars, so that what floats there
// stands above them and never on their keys.

export interface Edges {
  top: number;
  bottom: number;
}

/** Touching, give or take a shadow or a rounded pixel. */
const NEAR = 6;
/** A drawer pulled up this far is the page, not a bar: what floats goes over it. */
const TALL = 0.4;

/** The height of the bars standing on the window's foot, one on another. */
export function footRoom(bars: Edges[], height: number): number {
  let edge = height;
  for (const b of [...bars].sort((a, b) => b.bottom - a.bottom)) {
    if (b.bottom <= b.top || b.bottom - b.top > height * TALL) continue;
    if (b.bottom >= edge - NEAR && b.top < edge) edge = b.top;
  }
  return Math.max(0, height - edge);
}
