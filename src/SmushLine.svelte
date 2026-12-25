<script lang="ts">
  // The smush line (0.10.0): a smush is a point in the list, so it is
  // drawn as one, a thin green line with a handle above the first step
  // (under the title bar, which says what is smushed). Dragging it down presses
  // the steps it passes, and letting go smushes them; dragging it up past
  // the title bar unsmushes, when the steps were kept. A tap on the
  // handle opens a menu instead (Smush through a step, Smush all,
  // Unsmush): a long drag down a phone's list is awkward.
  //
  // A step (or a group, whole) counts as passed once the line is below its
  // middle. While dragging, the list scrolls once the line has sat at the
  // bottom or top edge of the pane a moment (edgescroll.ts).
  //
  // Once it moves, every card and group folds to its header, so a long list
  // is short to drag through; they open again, as they were, once the line
  // is let go and the smush is made (see fold).
  //
  // It counts on the apps' markup: beside it, somewhere in its parent, ListBar's
  // `.list-bar`; around both, the scrolling `.stack`; and in the list, a card as
  // `article > .body`, a group (GroupPanel's or the app's own) as an `li` with
  // `.inner` and `.tools` or `.gfoot`, and `.none` for an empty list's words.
  //
  // On touch the line moves only after a short hold: a swipe that starts
  // on the handle scrolls the list as any other (the handle lets the
  // browser pan until the hold), and a tap still opens the menu. Once
  // held, touchmove's default is prevented, so the page stays put. A
  // mouse or pen drags at once.
  import FoldVertical from '@lucide/svelte/icons/fold-vertical';
  import UnfoldVertical from '@lucide/svelte/icons/unfold-vertical';
  import GripHorizontal from '@lucide/svelte/icons/grip-horizontal';
  import { EdgeScroll, showing } from './edgescroll';
  import { count, type Noun } from './words';

  /** What it needs of the app: both apps' stores are one as they are. */
  interface Host {
    doc: unknown;
    recipe: { steps: object[]; smush?: { jams: unknown[] } };
    smushing: boolean;
    /** Press the first `n` steps into the picture; settles once that is done,
     *  or could not be. */
    smush(n: number): Promise<void>;
    unsmush(): void;
    stepName(step: object): string;
  }
  interface Props {
    host: Host;
    words: Noun;
    /** The list as drawn, and its blocks: a step, or a group with its steps. */
    list: HTMLOListElement | undefined;
    blocks: ({ kind: 'step' } | { kind: 'group'; steps: unknown[] })[];
  }
  let { host, words, list, blocks }: Props = $props();

  /** Steps through the end of each block: what a smush through it takes. */
  const ends = $derived.by(() => {
    let n = 0;
    return blocks.map((b) => (n += b.kind === 'step' ? 1 : b.steps.length));
  });
  /** The name of the last step of each block. */
  const names = $derived(ends.map((n) => host.stepName(host.recipe.steps[n - 1])));
  const kept = $derived(!!host.recipe.smush?.jams.length);

  let home = $state<HTMLDivElement>();
  /**
   * `live`: the line follows the finger (at once for a mouse, after the
   * hold on touch). `grip`: how far below the line the finger held it, so
   * the line stays that far above the finger whatever scrolls.
   */
  let drag = $state<{
    id: number;
    y0: number;
    y: number;
    grip: number;
    moved: boolean;
    live: boolean;
    touch: boolean;
  } | null>(null);
  /** How long a finger holds the handle before the line moves. */
  const HOLD_MS = 150;
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  /** Blocks the line has passed (down), or -1: past the title bar (up). */
  let passed = $state(0);
  let menu = $state(false);
  let raf = 0;

  /**
   * Fold the list to its headers, or open it again. By a class that hides the
   * cards' insides: they stay as they are, with the tab or the help open in
   * them, and which cards the user folded is not touched. The list keeps its
   * height meanwhile, so nothing scrolls or jumps under the finger.
   */
  let folded: HTMLOListElement | null = null;
  function fold(on: boolean) {
    if (on === !!folded) return;
    if (on && list) {
      list.style.minHeight = `${list.offsetHeight}px`;
      list.classList.add('smush-fold');
      folded = list;
    } else if (folded) {
      folded.style.minHeight = '';
      folded.classList.remove('smush-fold');
      folded = null;
    }
  }

  /** Where the line is drawn, from its home: set each frame by tick(). */
  let offset = $state(0);

  function children(): HTMLElement[] {
    return list ? ([...list.children] as HTMLElement[]).filter((c) => !c.classList.contains('none')) : [];
  }

  /** The pane that scrolls. */
  function pane(): HTMLElement | null {
    return home?.closest<HTMLElement>('.stack') ?? null;
  }

  /** The middle of the line's home row, on screen: where the line rests. */
  function homeMid(): number {
    const b = home!.getBoundingClientRect();
    return b.top + b.height / 2;
  }

  /**
   * As high as the line goes, from its home: nowhere, for there is nothing
   * above it to smush; or to the top of the title bar, to unsmush.
   */
  function ceiling(): number {
    const card = kept ? home!.parentElement?.querySelector('.list-bar') : null;
    return card ? Math.min(0, card.getBoundingClientRect().top - homeMid()) : 0;
  }

  function grab(e: PointerEvent) {
    if (!host.doc || host.smushing || !home) return;
    // The main button only: a right click's menu takes the release, which
    // left the line loose, on top of the first card.
    if (e.button !== 0) return;
    // Another finger, while one has the line.
    if (drag) return;
    const touch = e.pointerType === 'touch';
    // A mouse would select text; a finger must be left to scroll.
    if (!touch) e.preventDefault();
    menu = false;
    drag = { id: e.pointerId, y0: e.clientY, y: e.clientY, grip: 0, moved: false, live: false, touch };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', lost);
    if (touch) holdTimer = setTimeout(arm, HOLD_MS);
    else arm();
  }

  /** The hold is done (or a mouse took it): the line follows from here. */
  function arm() {
    if (!drag || !home) return;
    drag.live = true;
    drag.y0 = drag.y;
    drag.grip = drag.y - homeMid();
    edge.reset();
    raf = requestAnimationFrame(tick);
  }

  /**
   * Touch, on the handle itself from the start and not passive: a browser
   * decides at touchstart whether a touch's moves can be cancelled, so a
   * listener added later would come too late. Once the line is live it
   * cancels them (the finger moves the line, not the page), and it follows
   * the finger by these touch events too: if iOS takes the touch for a
   * scroll after all, pointer events stop with a pointercancel, but touch
   * events keep coming, so the line stays under the finger.
   */
  function holdStill(node: HTMLElement) {
    const moved = (e: TouchEvent) => {
      if (!drag?.live) return;
      if (e.cancelable) e.preventDefault();
      // The finger on the handle, not one resting elsewhere on the screen.
      const t = e.targetTouches[0];
      if (t) follow(t.clientY);
    };
    const ended = () => {
      if (drag?.live && drag.touch) finish();
    };
    node.addEventListener('touchmove', moved, { passive: false });
    node.addEventListener('touchend', ended);
    node.addEventListener('touchcancel', ended);
    return () => {
      node.removeEventListener('touchmove', moved);
      node.removeEventListener('touchend', ended);
      node.removeEventListener('touchcancel', ended);
      // Gone under the finger (another photo, say): nothing will say it let go.
      if (drag) cancel();
    };
  }

  function move(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return;
    // Moving with no button down: the release never reached the page (a
    // dialog or another window took it), so put the line back.
    if (!drag.touch && !(e.buttons & 1)) cancel();
    else follow(e.clientY);
  }

  function follow(y: number) {
    if (!drag) return;
    drag.y = y;
    if (!drag.live) {
      // Moving before the hold is a scroll: let it go.
      if (Math.abs(drag.y - drag.y0) > 8) cancel();
      return;
    }
    if (!drag.moved && Math.abs(drag.y - drag.y0) > 6) {
      drag.moved = true;
      fold(true);
    }
  }

  /** A pointercancel: before the hold, the browser is scrolling, so let go;
   *  a live touch carries on by its touch events (see holdStill). */
  function lost(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!(drag.live && drag.touch)) cancel();
  }

  // The list scrolls once the line has sat at its edge a moment.
  const edge = new EdgeScroll();

  /** How far inside the pane's edges the line stays, so its handle shows. */
  const INSET = 20;

  // Each frame: scroll at the edges, then draw the line where the finger
  // holds it and see what it has passed. The line is placed from the
  // finger and its home as they are on screen now, never from a running
  // sum, so no scroll (ours or the browser's) can leave it behind. A finger
  // above the line's ceiling leaves it (and the list) still there, and has
  // it again on its way back down. A finger past the pane leaves the line at
  // the pane's edge, in sight, and the list scrolls all the way: up to its
  // top, down to its last card.
  function tick() {
    if (!drag?.live || !home) return;
    const finger = drag.y - drag.grip;
    let held = finger;
    const p = pane();
    if (p) {
      // Asked of the finger, not of the held line: a home at the very foot of
      // the pane is below where the line is held, and the list would not move.
      const { top, bottom } = showing(p);
      held = Math.max(top + INSET, Math.min(bottom - INSET, finger));
      if (!drag.moved || (finger >= top && finger < homeMid() + ceiling())) edge.reset();
      else {
        // Past the last card there is only the room the folded cards left.
        const last = children().at(-1)?.getBoundingClientRect().bottom ?? 0;
        edge.step(p, finger, { down: last > bottom - 72 });
      }
    }
    offset = Math.max(ceiling(), held - homeMid());
    const line = homeMid() + offset;
    if (offset < -40 && kept) passed = -1;
    else {
      let n = 0;
      for (const c of children()) {
        const r = c.getBoundingClientRect();
        if (line > r.top + r.height / 2) n++;
        else break;
      }
      passed = n;
    }
    press();
    raf = requestAnimationFrame(tick);
  }

  /** The passed cards draw pressed: lower and dimmer, as if squeezed. */
  function press() {
    children().forEach((c, i) => {
      const on = drag?.moved && passed > 0 && i < passed;
      c.style.transition = 'transform 0.15s ease, opacity 0.15s ease';
      c.style.transform = on ? 'scale(0.97)' : '';
      c.style.opacity = on ? '0.45' : '';
    });
  }

  function stop() {
    clearTimeout(holdTimer);
    cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', release);
    window.removeEventListener('pointercancel', lost);
    const was = drag;
    drag = null;
    offset = 0;
    press();
    for (const c of children()) c.style.transition = '';
    return was;
  }

  function release(e: PointerEvent) {
    if (drag && e.pointerId === drag.id) finish();
  }

  /** Letting go: smush or unsmush by where the line is. */
  function finish() {
    if (!drag) return;
    const was = stop();
    // A tap opens the menu, but on the click that follows (see toggle):
    // opened here, a phone's click would land on the menu's backdrop.
    if (!was?.moved) {
      // nothing: toggle() does it
    } else if (passed === -1) {
      host.unsmush();
      fold(false);
    } else if (passed > 0) {
      void host.smush(ends[passed - 1]).finally(() => fold(false));
    } else fold(false);
    if (was?.moved) draggedAt = performance.now();
    passed = 0;
  }

  /** When a drag last ended: the click a drag may end with is not a tap. */
  let draggedAt = 0;

  /** A tap or a click (or Enter) on the handle: the menu. */
  function toggle() {
    if (performance.now() - draggedAt < 400) return;
    menu = !menu;
  }

  function cancel() {
    stop();
    fold(false);
    passed = 0;
  }

  function pick(through: number) {
    menu = false;
    void host.smush(through);
  }

  /** What letting go now does, said on the handle. */
  const label = $derived(
    host.smushing
      ? 'Smushing…'
      : !drag?.moved
      ? 'Smush'
      : passed === -1
        ? 'Unsmush'
        : passed > 0
          ? `Smush through ${names[passed - 1]}`
          : host.recipe.smush
            ? 'Drag down to smush more'
            : `Drag down past ${words.many}`,
  );
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.key === 'Escape' && menu) menu = false;
  }}
/>

{#if host.doc && (host.recipe.steps.length || host.recipe.smush)}
  <div class="home" bind:this={home}>
    <div class={['line', { dragging: drag?.moved, armed: drag?.live && !drag.moved }]} style:transform="translateY({offset}px)">
      <span class="rule"></span>
      <button
        class={['handle button', { primary: drag?.live, up: passed === -1 }]}
        onpointerdown={grab}
        onclick={toggle}
        {@attach holdStill}
        aria-haspopup="menu"
        aria-expanded={menu}
        title={kept
          ? `The smush line: drag down to smush the ${words.many} above it, up to unsmush; tap for a menu`
          : `The smush line: drag down to press the ${words.many} above it into one picture; tap for a menu`}
        aria-label="Smush line"
      >
        {#if passed === -1}<UnfoldVertical size={15} strokeWidth={1.75} />{:else}<GripHorizontal size={15} strokeWidth={1.75} />{/if}
        <span>{label}</span>
      </button>
      <span class="rule"></span>
    </div>
    {#if menu}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="scrim" onclick={() => (menu = false)}></div>
      <div class="menu" role="menu" aria-label="Smush through">
        {#each ends as through, i (i)}
          <button role="menuitem" onclick={() => pick(through)}>
            <FoldVertical size={17} strokeWidth={1.75} />
            <span class="mtext">
              {#if i === ends.length - 1 && ends.length > 1}
                <span>Smush all</span>
                <span class="dim">{count(through, words)}, through {names[i]}</span>
              {:else}
                <span>Through <span class="serif">{names[i]}</span></span>
                <span class="dim">{count(through, words)}</span>
              {/if}
            </span>
          </button>
        {/each}
        {#if kept}
          <button
            role="menuitem"
            onclick={() => {
              menu = false;
              host.unsmush();
            }}
          >
            <UnfoldVertical size={17} strokeWidth={1.75} />
            <span class="mtext"><span>Unsmush</span><span class="dim">the kept {words.many} back on top</span></span>
          </button>
        {/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  /* While the line is dragged: a card, a group of the user's and a setlist's
     group each show their header alone. */
  :global(.smush-fold article > .body),
  :global(.smush-fold > li > .inner),
  :global(.smush-fold > li > :is(.tools, .gfoot)) {
    display: none !important;
  }

  /* In the list's flow; the line itself moves with the finger, above the
     cards it passes. */
  .home {
    position: relative;
    z-index: 10;
    margin: -6px 0;
  }

  .line {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    will-change: transform;
  }

  .rule {
    flex: 1;
    height: 2px;
    border-radius: 1px;
    background: var(--accent-soft);
    transition: background 0.15s ease;
  }

  .armed .rule,
  .dragging .rule {
    background: var(--accent);
  }

  /* A key on the line, tinted; held, it is the green one (.primary). */
  .handle {
    flex: none;
    z-index: 1;
    gap: 6px;
    min-height: 30px;
    padding: 3px 14px;
    border-radius: 999px;
    color: var(--accent);
    font-size: 0.78rem;
    font-weight: 500;
    /* The browser may pan until the hold arms the line (see holdStill). */
    touch-action: pan-y;
    cursor: grab;
    -webkit-user-select: none;
    user-select: none;
    /* No iOS callout on the hold. */
    -webkit-touch-callout: none;
  }
  .handle:not(.primary) {
    --face: color-mix(in srgb, var(--accent) 18%, var(--key));
  }
  .handle.primary {
    color: var(--accent-fg);
  }
  .dragging .handle {
    cursor: grabbing;
  }

  .scrim {
    position: fixed;
    inset: 0;
    z-index: 3;
  }

  /* Opens under the handle, as Edit mode's Smush menu opens over its bar. */
  .menu {
    position: absolute;
    top: calc(100% + 6px);
    left: 50%;
    transform: translateX(-50%);
    z-index: 4;
    width: min(300px, calc(100vw - 32px));
    max-height: 60vh;
    overflow-y: auto;
    padding: 6px;
    border-radius: 16px;
    background: color-mix(in srgb, var(--card) 97%, transparent);
    backdrop-filter: saturate(180%) blur(22px);
    box-shadow: var(--raised);
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .menu button {
    justify-content: flex-start;
    gap: 10px;
    padding: 8px 10px;
    background: none;
    color: var(--accent);
    font-weight: 400;
    text-align: left;
  }

  .mtext {
    display: flex;
    flex-direction: column;
    min-width: 0;
    color: var(--fg);
  }

  .mtext .dim {
    font-size: 0.8rem;
  }
</style>
