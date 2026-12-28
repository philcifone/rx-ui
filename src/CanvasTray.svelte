<script lang="ts">
  // Shapes and text, from the top down, on the canvas and in the photo: one list
  // (layers.ts). The photo is one of the rows, so what lies under it is under its
  // row, and it opens to show what is in it, with the app's other steps as names
  // between: to show what changes what, and nothing to press.
  //
  // A row is dragged by its grip, into the photo and out of it too; its LED shows or
  // hides it, and a tap on its name opens its settings. The picture's LED only lifts
  // it off for a look: a file always has it.
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import Circle from '@lucide/svelte/icons/circle';
  import FileIcon from '@lucide/svelte/icons/file';
  import GripVertical from '@lucide/svelte/icons/grip-vertical';
  import ImageIcon from '@lucide/svelte/icons/image';
  import Lasso from '@lucide/svelte/icons/lasso';
  import Square from '@lucide/svelte/icons/square';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Type from '@lucide/svelte/icons/type';
  import { tick, untrack } from 'svelte';
  import { CrossWait } from './crosswait';
  import { EdgeScroll } from './edgescroll';
  import { tip } from './hold';
  import { changed, copied, hangs, isInside, itemKey, overPhoto, put, runName, runsOf, stepKey, thingAt, type Layers, type Spot, type Thing, type View } from './layers';
  import { newText } from './letters';
  import { ifLost } from './letgo';
  import { itemName, paperShares, type Item, type Size } from './paper';
  import { toTop } from './scroll';
  import ShapeCard from './ShapeCard.svelte';
  import Swatches from './Swatches.svelte';
  import TextCard from './TextCard.svelte';
  import { STEPS, type Noun } from './words';

  type Arm = 'rect' | 'ellipse' | 'loop';
  interface Props {
    layers: Layers;
    photo: Size;
    /** From the photo the steps run on to the finished one. Without it nothing can
     *  be moved into the photo or out of it. */
    view: View | null;
    /** A change; `done` false while a finger is still down. */
    onlayers: (l: Layers, done: boolean) => void;
    /** Something to say, on the stage. */
    ontell: (what: string) => void;
    /** The row in hand, by its key. */
    open: string | null;
    arm: Arm | null;
    lifted: boolean;
    /** What the app calls a step. */
    noun?: Noun;
    /** The size is being set: this waits. */
    disabled?: boolean;
  }
  let { layers, photo, view, onlayers, ontell, open = $bindable(), arm = $bindable(), lifted = $bindable(), noun = STEPS, disabled = false }: Props = $props();

  const paper = $derived(layers.paper);
  const items = $derived(paper.item ?? []);
  /** In the order they are laid down, as the steps run: the last is on top. Each
   *  with its place in the paper's own list. */
  const rows = $derived(items.map((it, i) => ({ it, i })));
  const within = $derived(layers.steps.filter((s) => s.it).length);
  /** The step a run breaks over while a row is dragged (`runsOf`). */
  let cut = $state<string>();
  const runs = $derived(runsOf(layers.steps, cut));
  let unfolded = $state(untrack(() => within > 0));
  let background = $state(false);
  // One card is open at a time, this one too; what is picked on the picture is shown.
  $effect(() => {
    if (open === null) return;
    background = false;
    if (isInside(open)) unfolded = true;
    // Its card comes to the top, picked here or on the picture.
    const key = open;
    void tick().then(() => open === key && toTop(list?.querySelector(`[data-row="${CSS.escape(key)}"]`)));
  });

  const SHAPES: { id: Arm; name: string; Icon: typeof Square }[] = [
    { id: 'rect', name: 'Rectangle', Icon: Square },
    { id: 'ellipse', name: 'Ellipse', Icon: Circle },
    { id: 'loop', name: 'Loop', Icon: Lasso },
  ];
  const iconOf = (it: Item) => (it.kind === 'photo' ? ImageIcon : it.kind === 'text' ? Type : it.shape === 'rect' ? Square : it.shape === 'ellipse' ? Circle : Lasso);
  const freshId = () => `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

  function addText() {
    arm = null;
    const it: Thing = { kind: 'text', color: '#161616', ...newText('Text', photo.w, photo.h, paperShares(paper.border, photo)) };
    onlayers({ ...layers, paper: { ...paper, item: [...items, it] } }, true);
    open = itemKey(items.length);
  }
  const change = (key: string, it: Thing, done = true) => onlayers(changed(layers, key, it), done);
  function drop(key: string) {
    onlayers(changed(layers, key, null), true);
    open = null;
  }
  function another(key: string) {
    const next = copied(layers, key, freshId());
    onlayers(next.layers, true);
    open = next.key;
  }

  /** Said when a thing changes places: what that means for it. */
  function tellMoved(it: Thing, inside: boolean, masked = false) {
    if (inside) ontell(view && hangs(it, view.from) ? `In the photo: it ends at the edge, and ${noun.many} after it change it` : `In the photo: ${noun.many} after it change it`);
    else ontell(masked ? 'On the canvas: whole, without its mask and opacity' : `On the canvas: whole, and no ${noun.one} changes it`);
  }

  function place(key: string, inside: boolean) {
    if (isInside(key) === inside) return;
    const next = put(layers, key, overPhoto(layers, inside), view, freshId());
    const it = thingAt(next.layers, next.key);
    if (next.key === key || !it) return;
    const masked = layers.steps.find((s) => stepKey(s.id) === key)?.masked;
    onlayers(next.layers, true);
    open = next.key;
    tellMoved(it, inside, masked);
  }

  // ---------------------------------------------------------------------
  // Dragging a row by its grip: over or under another, into the photo or out.

  let list: HTMLElement;
  let held = $state<string | null>(null);

  function lift(e: PointerEvent, from: string) {
    if (disabled || held !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    // The row is made anew when it goes into the photo or out: the list, which
    // stays, takes the finger.
    list.setPointerCapture(e.pointerId);
    open = null;
    held = from;
    const isPhoto = items[Number(from)]?.kind === 'photo';
    if (isPhoto) unfolded = false;
    // Each place is worked out from how it was: a way there and back loses nothing.
    const was = $state.snapshot(layers) as Layers;
    const mine = was.steps.findIndex((s) => stepKey(s.id) === from);
    if (mine > 0) cut = was.steps[mine - 1].id;
    const id = mine < 0 ? freshId() : was.steps[mine].id;
    const pane = list.closest<HTMLElement>('.scroll-well');
    const edge = new EdgeScroll();
    const cross = new CrossWait();
    let waiting = false;
    let [y, raf, last] = [e.clientY, 0, ''];

    const box = (key: string) => list.querySelector(`[data-row="${CSS.escape(key)}"]`)?.getBoundingClientRect();
    const past = (r: DOMRect | undefined) => !!r && y > r.top + r.height / 2;

    /** How far `y` is past the photo's edge that is nearest. */
    function past_() {
      const [head, all] = [box('photo'), list.querySelector('[data-photo]')?.getBoundingClientRect()];
      return head && all ? Math.min(Math.abs(y - (head.top + head.height / 2)), Math.abs(y - all.bottom)) : 0;
    }

    /** Where a row at `y` goes. */
    function spot(): Spot | null {
      const photoBox = list.querySelector('[data-photo]')?.getBoundingClientRect();
      const inPhoto = !isPhoto && view && past(box('photo')) && photoBox && y < photoBox.bottom - 4;
      if (inPhoto) {
        if (!unfolded) {
          unfolded = true; // its rows are there by the next frame
          return null;
        }
        const others = runsOf(layers.steps.filter((s) => stepKey(s.id) !== held), cut);
        const seen = others.filter((r) => box(rowOf(r)));
        const next = seen.find((r) => !past(box(rowOf(r))));
        const at = (next ? others.slice(0, others.indexOf(next)) : others).flat().length;
        return { inside: true, at };
      }
      const others = rows.filter((r) => itemKey(r.i) !== held);
      const above = others.filter((r) => (r.it.kind === 'photo' ? !!photoBox && y > photoBox.bottom - 4 : past(box(itemKey(r.i))))).length;
      return { inside: false, at: above };
    }

    function frame() {
      raf = requestAnimationFrame(frame);
      if (pane && !waiting) edge.step(pane, y);
      const to = spot();
      // Into the photo or out of it: held there a moment.
      const over = !!to && held !== null && isInside(held) !== to.inside;
      waiting = over && !cross.may(String(to.inside), past_(), edge.moving);
      if (waiting) return;
      if (over) edge.reset();
      else cross.reset();
      const now = to && `${to.inside} ${to.at}`;
      if (!to || now === last) return;
      last = now!;
      const next = put(was, from, to, view, id);
      if (next.key === held && JSON.stringify(next.layers) === JSON.stringify(layers)) return;
      const crossed = held !== null && isInside(held) !== isInside(next.key);
      held = next.key;
      onlayers(next.layers, false);
      const it = thingAt(next.layers, next.key);
      if (crossed && it) tellMoved(it, to.inside, mine >= 0 && was.steps[mine].masked);
    }

    const move = (ev: PointerEvent) => {
      if (ev.pointerId === e.pointerId) y = ev.clientY;
    };
    const end = (back: boolean) => {
      cancelAnimationFrame(raf);
      onlayers(back ? was : layers, true);
      held = null;
      cut = undefined;
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', gone);
      listening();
    };
    const up = (ev: PointerEvent) => ev.pointerId === e.pointerId && end(false);
    const gone = (ev: PointerEvent) => ev.pointerId === e.pointerId && end(true);
    const listening = ifLost(() => end(true));
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', gone);
    raf = requestAnimationFrame(frame);
  }

  /** What a run's row is called in the page: a thing by its key, others by theirs. */
  const rowOf = (run: { id: string; it?: Thing }[]) => (run[0].it ? stepKey(run[0].id) : `run:${run[0].id}`);
</script>

{#snippet thing(it: Thing, key: string)}
  {const Icon = $derived(iconOf(it))}
  {const name = $derived(itemName(it))}
  {const mine = $derived(open === key)}
  {const inside = $derived(isInside(key))}
  <div class={['item', { hid: it.off, held: held === key }]} data-row={key}>
    <div class="head">
      <span class="grip" onpointerdown={(e) => lift(e, key)} role="presentation" title="Drag up or down: the last is on top"><GripVertical size={18} strokeWidth={1.75} /></span>
      <button class="name" onclick={() => (open = mine ? null : key)} aria-expanded={mine}><Icon size={18} strokeWidth={1.75} /><span>{name}</span></button>
      <button class={['raised hk', { lit: !it.off }]} role="switch" aria-checked={!it.off} aria-label="Show {name}" title="Show it" onclick={() => change(key, { ...it, off: it.off ? undefined : true })}><i class="led"></i></button>
    </div>
    {#if mine}
      <div class="body">
        {#if it.kind === 'text'}
          <TextCard text={it} color={it.color} onchange={(patch, done) => change(key, { ...it, ...patch }, done)} />
        {:else}
          <ShapeCard shape={it} onchange={(next, done) => change(key, next, done)} />
        {/if}
        {#if view}
          <div class="where">
            <div class="segmented" role="radiogroup" aria-label="Where it is">
              <button role="radio" aria-checked={inside} class={{ on: inside }} onclick={() => place(key, true)}>In the photo</button>
              <button role="radio" aria-checked={!inside} class={{ on: !inside }} onclick={() => place(key, false)}>On the canvas</button>
            </div>
            <p class="dim">{inside ? `${noun.many[0].toUpperCase()}${noun.many.slice(1)} after it change it, and it ends at the photo's edge.` : 'Stays clean, and can lie over the border.'}</p>
          </div>
        {/if}
        <div class="ends">
          <button class="raised" onclick={() => another(key)}>Duplicate</button>
          <button class="icon danger" onclick={() => drop(key)} title="Delete" aria-label="Delete {name}" {@attach tip}><Trash2 size={18} strokeWidth={1.75} /></button>
        </div>
      </div>
    {/if}
  </div>
{/snippet}

<div class={['tray', { disabled }]} inert={disabled} bind:this={list}>
  <div class="adds">
    <span class="grow">Add</span>
    {#each SHAPES.map((s) => ({ ...s, on: arm === s.id })) as { id, name, Icon, on } (id)}
      <button class={['raised glow', { lit: on }]} aria-pressed={on} onclick={() => (arm = on ? null : id)} title={name} aria-label={name} {@attach tip}><Icon size={19} strokeWidth={1.75} /></button>
    {/each}
    <button class="raised glow" onclick={addText} title="Text" aria-label="Text" {@attach tip}><Type size={19} strokeWidth={1.75} /></button>
  </div>
  <div class="item">
    <div class="head">
      <span class="grip none"></span>
      <button
        class="name"
        aria-expanded={background}
        onclick={() => {
          background = !background;
          open = null;
        }}><FileIcon size={18} strokeWidth={1.75} /><span>Background</span></button
      >
      <span class="dot" style:background={paper.color}></span>
    </div>
    {#if background}
      <div class="body"><Swatches value={paper.color} label="Background" onpick={(color, done) => onlayers({ ...layers, paper: { ...paper, color } }, done)} /></div>
    {/if}
  </div>
  {#each rows as { it, i } (i)}
    {#if it.kind !== 'photo'}
      {@render thing(it, itemKey(i))}
    {:else}
      <div class={['item', { hid: lifted, held: held === itemKey(i), into: held !== null && isInside(held) }]} data-photo>
        <div class="head" data-row="photo">
          <span class="grip" onpointerdown={(e) => lift(e, itemKey(i))} role="presentation" title="Drag up or down: the last is on top"><GripVertical size={18} strokeWidth={1.75} /></span>
          <button class="name" onclick={() => (unfolded = !unfolded)} aria-expanded={view ? unfolded : undefined}>
            <ImageIcon size={18} strokeWidth={1.75} /><span>Photo</span>{#if within}<span class="count">{within} inside</span>{/if}
          </button>
          {#if view}
            <button class="fold" onclick={() => (unfolded = !unfolded)} aria-expanded={unfolded} aria-label="What is in the photo"><ChevronDown size={18} strokeWidth={1.75} /></button>
          {/if}
          <button class={['raised hk', { lit: !lifted }]} role="switch" aria-checked={!lifted} aria-label="Show Photo" title="Lift the photo off for a look. Files always have it." onclick={() => (lifted = !lifted)}><i class="led"></i></button>
        </div>
        {#if view && unfolded}
          <div class="inside">
            {#each runs as run (rowOf(run))}
              {const name = $derived(runName(run))}
              {#if run[0].it}
                {@render thing(run[0].it, stepKey(run[0].id))}
              {:else if name}
                <div class="run" data-row={rowOf(run)}>{name}</div>
              {/if}
            {/each}
            {#if !within}<p class="none-yet dim">Drag text or a shape in here.</p>{/if}
          </div>
        {/if}
      </div>
    {/if}
  {/each}
</div>

<style>
  .tray {
    transition: opacity 0.15s;
  }

  .disabled {
    opacity: 0.45;
  }

  .adds,
  .head {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .adds {
    margin: 2px 2px 12px;
  }

  .adds .raised {
    display: grid;
    place-items: center;
    width: 48px;
    height: 40px;
    padding: 0;
  }

  .grow {
    flex: 1;
    font-size: 0.85rem;
    color: var(--fg-dim);
  }

  .item {
    --under: var(--card);
    margin: 0 0 10px;
    border-radius: var(--radius-lg, 14px);
    background: var(--card);
    box-shadow: var(--raised-low, var(--raised));
  }

  .item:last-child {
    margin-bottom: 2px;
  }

  .held {
    outline: 2.5px solid var(--accent);
  }

  .head {
    gap: 2px;
    min-height: 46px;
    padding: 0 10px 0 2px;
  }

  .grip {
    flex: none;
    display: grid;
    place-items: center;
    width: 34px;
    min-height: 44px;
    color: var(--fg-dim);
    cursor: grab;
    touch-action: none;
  }

  .grip.none {
    width: 14px;
    cursor: default;
  }

  .name {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 9px;
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--fg);
    font-family: var(--font-head, inherit);
    font-size: 1.05rem;
    text-align: left;
  }

  .name span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .name :global(svg) {
    flex: none;
    color: var(--fg-dim);
  }

  .hid .name {
    opacity: 0.45;
  }

  .hk {
    flex: none;
    display: grid;
    place-items: center;
    width: 44px;
    height: 26px;
    min-width: 0;
    min-height: 0;
    padding: 0;
  }

  .led {
    width: 20px;
    height: 4px;
    border-radius: 2px;
    background: color-mix(in srgb, var(--fg) 24%, transparent);
    transition:
      background 0.1s,
      box-shadow 0.1s;
  }

  .lit .led {
    background: var(--accent);
    box-shadow: 0 0 6px 1px var(--accent);
  }

  .dot {
    flex: none;
    width: 24px;
    height: 24px;
    margin-right: 7px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px rgb(128 128 128 / 0.55);
  }

  /* The photo's own list, in its card. */
  .into {
    outline: 2.5px solid var(--accent);
  }

  .count {
    flex: none;
    color: var(--fg-dim);
    font-family: var(--font, inherit);
    font-size: 0.85rem;
  }

  .fold {
    flex: none;
    display: grid;
    place-items: center;
    width: 40px;
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--accent);
  }

  .fold :global(svg) {
    transition: rotate 0.15s;
  }

  .fold[aria-expanded='true'] :global(svg) {
    rotate: 180deg;
  }

  .inside {
    margin: 0 8px 0 20px;
    padding-bottom: 1px;
  }

  .inside .item {
    margin-bottom: 8px;
  }

  .none-yet {
    margin: 0;
    padding: 2px 2px 12px;
    font-size: 0.88rem;
  }

  /* Other steps, between what they are over and what they are under. */
  .run {
    display: flex;
    align-items: center;
    gap: 9px;
    min-height: 26px;
    margin: 0 4px 8px;
    color: var(--fg-dim);
    font-size: 0.85rem;
  }

  .run::before,
  .run::after {
    content: '';
    flex: 1;
    border-top: var(--hairline);
  }

  .run::before {
    flex: 0 0 12px;
  }

  .where {
    display: grid;
    gap: 6px;
  }

  .where p {
    margin: 0;
    font-size: 0.84rem;
  }

  .ends {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .ends .raised {
    min-height: 36px;
    padding: 0 14px;
  }

  .body {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    padding: 2px 14px 14px;
  }
</style>
