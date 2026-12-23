// A phone's pane under the picture: where its grabber can leave it, and
// which place a drag settles in. Kept apart from its component
// (Handle.svelte) so it can be tested.
//
// Places are the picture's share of picture and pane together, in fr out
// of 100, which is also how an app writes its grid's rows.

/** Pulled up, resting, or down to just the grabber. */
export type Place = 'expanded' | 'normal' | 'down';
export type Shares = Record<Place, number>;

/** photoRx's and glitchRx's. An app with other rows passes its own. */
export const SHARES: Shares = { expanded: 22, normal: 52, down: 100 };
const ORDER: Place[] = ['expanded', 'normal', 'down'];

/** Less than this is a tap, not a drag, px. */
export const TAP = 6;
/** A drag longer than this always goes somewhere, px. */
const SWIPE = 36;

/** The picture's share, `dy` px into a drag that began at `share`. `span`
 *  is the height of both together. The pane stops short of the top. */
export const dragged = (share: number, dy: number, span: number): number =>
  Math.min(100, Math.max(12, share + (dy / span) * 100));

/**
 * Where a drag let go of at share `at` settles: the nearest place. A real
 * swipe that would land back where it started goes one place on instead,
 * in its direction (`dy` is positive downwards).
 */
export function settle(from: Place, at: number, dy: number, shares: Shares = SHARES): Place {
  const to = ORDER.reduce((a, b) => (Math.abs(shares[b] - at) < Math.abs(shares[a] - at) ? b : a));
  if (to !== from || Math.abs(dy) <= SWIPE) return to;
  const i = ORDER.indexOf(from) + Math.sign(dy);
  return ORDER[Math.min(ORDER.length - 1, Math.max(0, i))];
}

/** A tap pulls a resting pane up; otherwise it goes back to resting. */
export const tapped = (from: Place): Place => (from === 'normal' ? 'expanded' : 'normal');
