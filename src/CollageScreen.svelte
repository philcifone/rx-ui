<script lang="ts">
  // Placing a Collage's copies takes the steps' place in the panel, as the
  // mask screen does. A tile for each copy, in the order they lie (the last on
  // top), dragged into another order; and a key for another copy. What else a
  // copy can do is on the photo, beside it (CollageStage). The mask with a
  // pencil leads back to what is copied.
  //
  // A tile is picked up by dragging it sideways, or by holding it; a drag up or
  // down scrolls the panel. While one is in the air the others make room, and
  // the list changes once, when it is put down.
  import CopyPlus from '@lucide/svelte/icons/copy-plus';
  import type { Attachment } from 'svelte/attachments';
  import { MAX_COPIES, addCopy, moveCopy } from './collage';
  import type { CollageHost } from './collagehost';
  import DoneKey from './DoneKey.svelte';
  import HeadKey from './HeadKey.svelte';
  import MaskPen from './MaskPen.svelte';

  interface Props {
    host: CollageHost;
    /** The step's name. */
    name: string;
  }
  let { host, name }: Props = $props();

  const copies = $derived(host.piece?.copy ?? []);
  const cut = $derived(host.cutout === 'empty' ? null : host.cutout);

  // -- Putting the tiles in another order ----------------------------------------

  const HOLD_MS = 300;
  const SLOP = 6;
  let tiles = $state<HTMLElement>();
  /** The tile in the air, the place it would go to, and how far it is moved. */
  let air = $state<{ from: number; to: number; dx: number; dy: number } | null>(null);
  /** Where every tile lies while none is in the air. */
  let places: { x: number; y: number }[] = [];
  let press: { id: number; i: number; x: number; y: number; timer: number } | null = null;
  /** The click after a drag is not a tap. */
  let dragged = false;

  function pickUp(node: HTMLElement) {
    if (!press || air || copies.length < 2) return;
    clearTimeout(press.timer);
    places = Array.from(tiles!.querySelectorAll<HTMLElement>('.tile')).map((t) => ({
      x: t.offsetLeft + t.offsetWidth / 2,
      y: t.offsetTop + t.offsetHeight / 2,
    }));
    dragged = true;
    node.setPointerCapture(press.id);
    air = { from: press.i, to: press.i, dx: 0, dy: 0 };
  }

  function down(e: PointerEvent, i: number) {
    if (e.button !== 0 || !e.isPrimary) return;
    dragged = false;
    const node = e.currentTarget as HTMLElement;
    press = { id: e.pointerId, i, x: e.clientX, y: e.clientY, timer: window.setTimeout(() => pickUp(node), HOLD_MS) };
  }

  function move(e: PointerEvent) {
    if (!press || e.pointerId !== press.id) return;
    const [dx, dy] = [e.clientX - press.x, e.clientY - press.y];
    if (!air) {
      if (Math.hypot(dx, dy) < SLOP) return;
      clearTimeout(press.timer);
      // Up or down is the panel's to scroll, for a finger.
      if (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) return void (press = null);
      pickUp(e.currentTarget as HTMLElement);
    }
    if (!air) return;
    const at = places[air.from];
    const far = places.map((p) => Math.hypot(p.x - at.x - dx, p.y - at.y - dy));
    air = { ...air, dx, dy, to: far.indexOf(Math.min(...far)) };
  }

  function end(put: boolean) {
    if (press) clearTimeout(press.timer);
    press = null;
    const a = air;
    air = null;
    if (a && put) moveCopy(host, a.from, a.to);
  }

  /** The place tile `i` has now, and how far that is from its own. */
  function slot(i: number): number {
    if (!air) return i;
    if (i === air.from) return air.to;
    if (i > air.from && i <= air.to) return i - 1;
    if (i < air.from && i >= air.to) return i + 1;
    return i;
  }
  function shift(i: number): string | null {
    if (!air) return null;
    if (i === air.from) return `${air.dx}px ${air.dy}px`;
    const [p, q] = [places[i], places[slot(i)]];
    return p && q ? `${q.x - p.x}px ${q.y - p.y}px` : null;
  }

  /** With a tile in the air the finger no longer scrolls: only a listener that
   *  may cancel can say so. */
  const stay: Attachment<HTMLElement> = (node) => {
    const hold = (e: TouchEvent) => air && e.cancelable && e.preventDefault();
    node.addEventListener('touchmove', hold, { passive: false });
    return () => node.removeEventListener('touchmove', hold);
  };
</script>

<div class="screen" role="group" aria-label="Copies">
  <div class="head lip">
    <h3 class="title serif">{name}</h3>
    <HeadKey title="Edit the mask: what is copied" label="Edit the mask" onclick={() => host.placing && host.editOutline(host.placing)}>
      <MaskPen size={21} />
    </HeadKey>
    <DoneKey title="Done placing (Enter)" onclick={() => host.stopPlacing()} />
  </div>
  <div class="copies scroll-well">
    {#if host.cutout === 'empty'}
      <p class="note dim">Nothing is masked yet.</p>
    {:else}
      <div class={['tiles', { sorting: air }]} bind:this={tiles} role="group" aria-label="Copies, the last on top" {@attach stay}>
        {#each copies as c, i (i)}
          <button
            class={['button tile', { on: i === host.activeCopy, air: air?.from === i }]}
            style:translate={shift(i)}
            aria-pressed={i === host.activeCopy}
            aria-label="Copy {i + 1}"
            title="Drag to put it above or below the others"
            onpointerdown={(e) => down(e, i)}
            onpointermove={move}
            onpointerup={() => end(true)}
            onpointercancel={() => end(false)}
            oncontextmenu={(e) => e.preventDefault()}
            onclick={() => !dragged && (host.activeCopy = i)}
          >
            <span class="thumb">{#if cut}<img src={cut.url} alt="" draggable="false" style:transform="rotate({c.angle ?? 0}deg) scaleX({c.flip ? -1 : 1})" />{/if}</span>
            {slot(i) + 1}
          </button>
        {/each}
        <button class="button add" onclick={() => addCopy(host)} disabled={!cut || copies.length >= MAX_COPIES} aria-label="Another copy" title="Another copy">
          <CopyPlus size={18} strokeWidth={1.75} />
        </button>
      </div>
      {#if cut && !copies.length}<p class="note dim">No copies. Drag one out of the original.</p>{/if}
    {/if}
  </div>
</div>

<style>
  .screen {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  /* As the mask screen's, so its keys stay put between the two. */
  .head {
    --under: var(--pane, var(--bg));
    position: relative;
    z-index: 2;
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 var(--pad) 0 calc(var(--pad) + 4px);
    background: var(--under);
  }

  .title {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 1rem;
    font-weight: 400;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .copies {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 12px var(--pad) calc(var(--pad) + env(safe-area-inset-bottom));
  }

  .tiles {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .tile {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    padding: 3px 12px 3px 6px;
    font-variant-numeric: tabular-nums;
    /* Sideways is a drag; up and down still scrolls. */
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .tile.on {
    --under: color-mix(in srgb, var(--accent) 22%, var(--card));
    background: var(--under);
    color: var(--accent);
  }
  .sorting .tile {
    transition: translate 0.18s ease-out;
  }
  .sorting .tile.air {
    z-index: 2;
    transition: none;
    scale: 1.06;
    cursor: grabbing;
  }
  .add {
    min-height: 44px;
    padding: 3px 14px;
  }
  .thumb {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
  }
  .thumb img {
    max-width: 30px;
    max-height: 30px;
  }

  .note {
    margin: 8px 4px;
    font-size: 0.9rem;
  }
</style>
