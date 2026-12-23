<script lang="ts">
  // The grabber on a phone's bottom pane, as an iOS sheet's: the pane
  // follows the finger and the picture grows or shrinks with it; let go, it
  // goes to the nearest of three places. A tap pulls it up or lets it back
  // down, or brings it back when it is down. The rules are in pane.ts.
  //
  // The app owns the layout: it writes its rows from `ondrag`'s share while
  // a finger is down, else from `place`, and eases between them.
  import { SHARES, TAP, dragged, settle, tapped, type Place, type Shares } from './pane';

  interface Props {
    place: Place;
    onplace: (place: Place) => void;
    /** The picture's share under the finger, 0 to 100; null once let go. */
    ondrag: (share: number | null) => void;
    /** The two it divides the room between, measured as a drag begins. */
    picture: HTMLElement | undefined;
    pane: HTMLElement | undefined;
    /** Where the places are, if not at the family's. */
    shares?: Shares;
    /** What a tap does from each place, for screen readers. */
    labels: Record<Place, string>;
  }

  let { place, onplace, ondrag, picture, pane, shares = SHARES, labels }: Props = $props();

  let grab: { y: number; share: number; span: number } | null = null;
  /** The share now, once the finger has moved enough to be a drag. */
  let at: number | null = null;

  function down(e: PointerEvent & { currentTarget: HTMLElement }) {
    if (e.button !== 0 || !e.isPrimary || !picture || !pane) return;
    // The pane's rounded top overlaps the picture: top to bottom, not a sum.
    const { top, height } = picture.getBoundingClientRect();
    const span = pane.getBoundingClientRect().bottom - top;
    if (span <= 0) return;
    grab = { y: e.clientY, share: (height / span) * 100, span };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function move(e: PointerEvent) {
    if (!grab) return;
    const dy = e.clientY - grab.y;
    if (at === null && Math.abs(dy) < TAP) return;
    at = dragged(grab.share, dy, grab.span);
    ondrag(at);
  }

  function up(e: PointerEvent) {
    if (!grab) return;
    const to = at === null ? tapped(place) : settle(place, at, e.clientY - grab.y, shares);
    cancel();
    if (to !== place) onplace(to);
  }

  function cancel() {
    if (at !== null) ondrag(null);
    grab = at = null;
  }
</script>

<button
  class="handle"
  aria-label={labels[place]}
  aria-expanded={place === 'expanded'}
  onpointerdown={down}
  onpointermove={move}
  onpointerup={up}
  onpointercancel={cancel}
  onclick={(e) => {
    // Pointer taps are handled on pointerup; this is the keyboard.
    if (e.detail === 0) onplace(tapped(place));
  }}
>
  <span></span>
</button>

<style>
  .handle {
    display: grid;
    place-items: center;
    flex: none;
    width: 100%;
    min-height: 22px;
    padding: 0;
    border: none;
    border-radius: var(--radius-lg) var(--radius-lg) 0 0;
    background: none;
    /* The drag is ours, not a scroll. */
    touch-action: none;
    cursor: grab;
  }
  .handle:hover:not(:disabled) {
    background: none;
  }
  .handle:focus-visible {
    outline-offset: -3px;
  }
  span {
    width: 36px;
    height: 5px;
    border-radius: 3px;
    background: var(--fill-strong);
  }
</style>
