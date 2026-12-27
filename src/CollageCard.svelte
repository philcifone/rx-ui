<script lang="ts">
  // A Collage step's controls, in its card. Two icon keys, each its own light
  // (a hold or the mouse shows the name): Cuts, then Move, which comes beside it once there is something to
  // move. One or neither is on, and only a press changes that: a key turns its
  // own on, and pressed again (or Done) off. Neither leads to the other. With
  // neither on, the copies' tiles are there already; one tapped starts Move
  // with it in hand.
  //
  // Cuts: a tile for each piece, and a key for another. Under them, the mask's
  // parts and settings of the piece in hand, or, for another (and while there
  // is none), a key for each mask tool. Move: a tile for each
  // copy, in the order they lie (the last on top), dragged into another order,
  // and what can be done with the one in hand.
  //
  // A tile is picked up by dragging it sideways, or by holding it; a drag up or
  // down scrolls the panel. While one is in the air the others make room, and
  // the pile changes once, when it is put down.
  import Flip from '@lucide/svelte/icons/carets-to-axis-dashed-vertical';
  import CopyPlus from '@lucide/svelte/icons/copy-plus';
  import Plus from '@lucide/svelte/icons/plus';
  import Move from '@lucide/svelte/icons/move';
  import Scissors from '@lucide/svelte/icons/scissors';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import type { Attachment } from 'svelte/attachments';
  import { addCopy, canAdd, flipCopy, moveCopy, removeCopy } from './collage';
  import type { CollageHost, CollageMode, PieceShown } from './collagehost';
  import { tip } from './hold';
  import type { MaskHost } from './maskhost';
  import MaskAdd from './MaskAdd.svelte';
  import MaskScreen from './MaskScreen.svelte';
  import { toTop } from './scroll';

  interface Props {
    host: CollageHost & MaskHost;
    /** The step. */
    id: string;
    disabled?: boolean;
  }
  let { host, id, disabled = false }: Props = $props();

  const mode = $derived(host.collage?.id === id ? host.collage.mode : null);
  const some = $derived(host.hasPieces(id));
  const KEYS: { mode: CollageMode; name: string; Icon: typeof Move }[] = [
    { mode: 'cut', name: 'Cuts', Icon: Scissors },
    { mode: 'move', name: 'Move', Icon: Move },
  ];
  const press = (m: CollageMode) => (mode === m ? host.stopCollage() : host.startCollage(id, m));

  /** Starting brings the card to the top of the panel: it needs the room. */
  let root = $state<HTMLElement>();
  const works = $derived(mode !== null);
  $effect(() => {
    if (works) toTop(root?.closest('article'));
  });

  /** The tools for another piece are open, in place of the one in hand's. */
  let starting = $state(false);
  $effect(() => {
    if (mode !== 'cut') starting = false;
  });
  function start(cut: () => void) {
    starting = false;
    cut();
  }
  function pick(i: number) {
    starting = false;
    host.pickPiece(i);
  }

  const pile = $derived(mode !== 'cut' && host.collageCard === id ? host.pile : []);
  function take(i: number) {
    if (mode !== 'move') host.startCollage(id, 'move');
    host.activeCopy = i;
  }
  const cutOf = (p: PieceShown | undefined) => (p?.cut && p.cut !== 'empty' ? p.cut : null);

  // -- Putting the tiles in another order ----------------------------------------

  const HOLD_MS = 300;
  const SLOP = 6;
  let tiles = $state<HTMLElement>();
  /** The tile in the air, the place it would go to, and how far it is moved. */
  let air = $state<{ from: number; to: number; dx: number; dy: number } | null>(null);
  /** Where every tile lies while none is in the air. */
  let places: { x: number; y: number }[] = [];
  let finger: { id: number; i: number; x: number; y: number; timer: number } | null = null;
  /** The click after a drag is not a tap. */
  let dragged = false;

  function pickUp(node: HTMLElement) {
    if (!finger || air || pile.length < 2) return;
    clearTimeout(finger.timer);
    places = Array.from(tiles!.querySelectorAll<HTMLElement>('.tile')).map((t) => ({
      x: t.offsetLeft + t.offsetWidth / 2,
      y: t.offsetTop + t.offsetHeight / 2,
    }));
    dragged = true;
    node.setPointerCapture(finger.id);
    air = { from: finger.i, to: finger.i, dx: 0, dy: 0 };
  }

  function down(e: PointerEvent, i: number) {
    dragged = false;
    if (mode !== 'move' || e.button !== 0 || !e.isPrimary) return;
    const node = e.currentTarget as HTMLElement;
    finger = { id: e.pointerId, i, x: e.clientX, y: e.clientY, timer: window.setTimeout(() => pickUp(node), HOLD_MS) };
  }

  function move(e: PointerEvent) {
    if (!finger || e.pointerId !== finger.id) return;
    const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
    if (!air) {
      if (Math.hypot(dx, dy) < SLOP) return;
      clearTimeout(finger.timer);
      // Up or down is the panel's to scroll, for a finger.
      if (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) return void (finger = null);
      pickUp(e.currentTarget as HTMLElement);
    }
    if (!air) return;
    const at = places[air.from];
    const far = places.map((p) => Math.hypot(p.x - at.x - dx, p.y - at.y - dy));
    air = { ...air, dx, dy, to: far.indexOf(Math.min(...far)) };
  }

  function end(put: boolean) {
    if (finger) clearTimeout(finger.timer);
    finger = null;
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

{#snippet thumb(p: PieceShown | undefined, turn = '')}
  <span class={['thumb', { coming: p && !p.cut }]}>{#if cutOf(p)}<img src={cutOf(p)?.url} alt="" draggable="false" style:transform={turn} />{/if}</span>
{/snippet}

<div class="modes" bind:this={root} role="group" aria-label="Collage">
  {#each KEYS as { mode: m, name, Icon } (m)}
    {#if m === 'cut' || some}
      <button class={['raised glow', { lit: mode === m }]} aria-pressed={mode === m} {disabled} onclick={() => press(m)} title={name} aria-label={name} {@attach tip}>
        <Icon size={20} strokeWidth={1.75} />
      </button>
    {/if}
  {/each}
</div>

{#if mode === 'cut'}
  {#if host.collagePieces.length}
    <div class="tiles" role="group" aria-label="Cuts">
      {#each host.collagePieces as p, i (i)}
        <button class={['button tile', { on: i === host.activePiece && !starting }]} aria-pressed={i === host.activePiece} aria-label="Cut {i + 1}" onclick={() => pick(i)}>
          {@render thumb(p)}
          {i + 1}
        </button>
      {/each}
      <button class={['button start', { on: starting }]} aria-expanded={starting} aria-label="New cut" title="New cut" onclick={() => (starting = !starting)} {@attach tip}>
        <Scissors size={18} strokeWidth={1.75} />
        <Plus size={14} strokeWidth={2.25} />
      </button>
    </div>
  {/if}
  {#if starting || host.activePiece === null}
    <h4>New Cut</h4>
    <MaskAdd
      {host}
      label="New Cut"
      onadd={(from) => start(() => host.cutPiece(from))}
      onpaste={() => start(() => host.pastePiece())}
    />
  {:else}
    <h4>Cut {host.activePiece + 1}</h4>
    {#key host.activePiece}<MaskScreen {host} inline />{/key}
  {/if}
{:else if pile.length}
  <div class={['tiles', { sorting: air }]} bind:this={tiles} role="group" aria-label="Copies, the last on top" {@attach stay}>
    {#each pile as c, i (i)}
      <button
        class={['button tile', { on: mode && i === host.activeCopy, air: air?.from === i }]}
        {disabled}
        style:translate={shift(i)}
        aria-pressed={!!mode && i === host.activeCopy}
        aria-label="Copy {i + 1}"
        title={mode ? 'Drag to put it above or below the others' : 'Move this copy'}
        onpointerdown={(e) => down(e, i)}
        onpointermove={move}
        onpointerup={() => end(true)}
        onpointercancel={() => end(false)}
        oncontextmenu={(e) => e.preventDefault()}
        onclick={() => !dragged && take(i)}
      >
        {@render thumb(host.collagePieces.find((p) => p.n === c.piece), `rotate(${c.angle ?? 0}deg) scaleX(${c.flip ? -1 : 1})`)}
        {slot(i) + 1}
      </button>
    {/each}
  </div>
  {#if mode}
  <div class="tools" role="group" aria-label="The copy in hand">
    <button class="button" onclick={() => addCopy(host)} disabled={!canAdd(host)} title="Another copy" aria-label="Another copy" {@attach tip}>
      <CopyPlus size={18} strokeWidth={1.75} />
    </button>
    <button class="button" onclick={() => flipCopy(host)} disabled={host.activeCopy === null} title="Flip" aria-label="Flip" {@attach tip}>
      <Flip size={18} strokeWidth={1.75} />
    </button>
    <button class="button red" onclick={() => removeCopy(host)} disabled={host.activeCopy === null} title="Remove this copy" aria-label="Remove this copy" {@attach tip}>
      <Trash2 size={18} strokeWidth={1.75} />
    </button>
  </div>
  {/if}
{/if}

<style>
  .modes,
  .tools {
    display: flex;
    gap: 8px;
  }
  /* As the Steps card's keys. */
  .modes .raised {
    display: grid;
    place-items: center;
    width: 56px;
    height: 44px;
    min-height: 0;
    padding: 0;
  }
  h4 {
    margin: 4px 0 -4px;
    font: inherit;
    font-size: 0.8125rem;
    font-weight: 500;
  }
  .tools {
    gap: 6px;
  }
  .tools .button {
    flex: 1;
    display: grid;
    place-items: center;
    min-width: 0;
    max-width: 72px;
    min-height: 40px;
    padding: 0;
    color: var(--accent);
  }
  .tools .red {
    color: var(--danger);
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
    padding: 3px 11px 3px 6px;
    font-variant-numeric: tabular-nums;
    /* Sideways is a drag; up and down still scrolls. */
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .start {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 3px;
    min-height: 44px;
    padding: 3px 11px;
    color: var(--accent);
  }
  .start.on,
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
  .thumb {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
  }
  /* Its picture is being made. */
  .coming::before {
    content: '';
    width: 22px;
    height: 22px;
    border-radius: 6px;
    background: currentColor;
    opacity: 0.12;
    animation: coming 0.9s ease-in-out infinite alternate;
  }
  @keyframes coming {
    to {
      opacity: 0.35;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .coming::before {
      animation: none;
    }
  }
  .thumb img {
    max-width: 30px;
    max-height: 30px;
  }
</style>
