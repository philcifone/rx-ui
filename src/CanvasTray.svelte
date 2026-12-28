<script lang="ts">
  // What is on a canvas, from the top down: the picture is one of the rows, so
  // what lies under it is under its row. A row is dragged by its grip, its LED
  // shows or hides it, and a tap on its name opens its settings. The picture's LED
  // only lifts it off for a look: a file always has it.
  import Circle from '@lucide/svelte/icons/circle';
  import FileIcon from '@lucide/svelte/icons/file';
  import GripVertical from '@lucide/svelte/icons/grip-vertical';
  import ImageIcon from '@lucide/svelte/icons/image';
  import Lasso from '@lucide/svelte/icons/lasso';
  import Square from '@lucide/svelte/icons/square';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Type from '@lucide/svelte/icons/type';
  import { tip } from './hold';
  import { newText } from './letters';
  import { ifLost } from './letgo';
  import { itemName, paperShares, type Drawing, type Item, type Paper, type Size, type Words } from './paper';
  import SliderRow from './SliderRow.svelte';
  import { SLIDER_STEPS } from './slider';
  import Swatches from './Swatches.svelte';
  import TextCard from './TextCard.svelte';

  type Arm = 'rect' | 'ellipse' | 'loop';
  interface Props {
    paper: Paper;
    photo: Size;
    onpaper: (p: Paper) => void;
    open: number | null;
    arm: Arm | null;
    lifted: boolean;
    /** The size is being set: this waits. */
    disabled?: boolean;
  }
  let { paper, photo, onpaper, open = $bindable(), arm = $bindable(), lifted = $bindable(), disabled = false }: Props = $props();

  const items = $derived(paper.item ?? []);
  /** From the top down, each with its place in the paper's own list. */
  const rows = $derived(items.map((it, i) => ({ it, i })).reverse());
  let background = $state(false);
  // One card is open at a time, this one too.
  $effect(() => {
    if (open !== null) background = false;
  });

  const SHAPES: { id: Arm; name: string; Icon: typeof Square }[] = [
    { id: 'rect', name: 'Rectangle', Icon: Square },
    { id: 'ellipse', name: 'Ellipse', Icon: Circle },
    { id: 'loop', name: 'Loop', Icon: Lasso },
  ];
  const iconOf = (it: Item) => (it.kind === 'photo' ? ImageIcon : it.kind === 'text' ? Type : it.shape === 'rect' ? Square : it.shape === 'ellipse' ? Circle : Lasso);

  function addText() {
    arm = null;
    const it: Words = { kind: 'text', color: '#161616', ...newText('Text', photo.w, photo.h, paperShares(paper.border, photo)) };
    const top = items.length;
    onpaper({ ...paper, item: [...items, it] });
    open = top;
  }
  const change = (i: number, patch: object) => onpaper({ ...paper, item: items.map((it, k) => (k === i ? ({ ...it, ...patch } as Item) : it)) });
  function drop(i: number) {
    onpaper({ ...paper, item: items.filter((_, k) => k !== i) });
    open = null;
  }

  // A shape's fill: none, a color, or one that runs into another.
  type Fill = 'none' | 'color' | 'gradient';
  const FILLS: { id: Fill; name: string }[] = [
    { id: 'none', name: 'No fill' },
    { id: 'color', name: 'Color' },
    { id: 'gradient', name: 'Gradient' },
  ];
  const fillOf = (it: Drawing): Fill => (!it.fill ? 'none' : it.fill_to ? 'gradient' : 'color');
  function setFill(i: number, it: Drawing, to: Fill) {
    const fill = to === 'none' ? undefined : (it.fill ?? '#d79921');
    // With neither, there would be nothing to see.
    const line = to === 'none' && !it.line ? { line: 0.004, line_color: it.line_color ?? '#161616' } : {};
    change(i, { fill, fill_to: to === 'gradient' ? (it.fill_to ?? '#b23a2e') : undefined, turn: to === 'gradient' ? it.turn : undefined, ...line });
  }
  // Its border: finer steps where it is thin.
  const THICK = 0.1;
  const lineAt = (pos: number) => Math.round(THICK * (pos / SLIDER_STEPS) ** 2 * 1e5) / 1e5;
  const lineText = (v: number) => (v * 100).toFixed(1);

  // ---------------------------------------------------------------------
  // Dragging a row over or under another, by its grip.
  let list: HTMLElement;
  let held = $state<number | null>(null);
  function lift(e: PointerEvent, from: number) {
    if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    open = null;
    held = from;
    const was = $state.snapshot(paper) as Paper;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId || held === null) return;
      for (const row of list.querySelectorAll<HTMLElement>('[data-row]')) {
        const to = Number(row.dataset.row);
        const b = row.getBoundingClientRect();
        if (to === held || ev.clientY < b.top || ev.clientY > b.bottom) continue;
        // Past its middle, so nothing swaps back and forth.
        const mid = b.top + b.height / 2;
        if (to < held ? ev.clientY < mid : ev.clientY > mid) return;
        const next = [...items];
        next.splice(to, 0, ...next.splice(held, 1));
        held = to;
        return onpaper({ ...paper, item: next });
      }
    };
    const end = (put: boolean) => {
      if (put) onpaper(was);
      held = null;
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
  }
</script>

{#snippet shape(it: Drawing, i: number)}
  {const fill = $derived(fillOf(it))}
  <div class="segmented" role="radiogroup" aria-label="Fill">
    {#each FILLS as f (f.id)}
      <button role="radio" aria-checked={fill === f.id} class={{ on: fill === f.id }} onclick={() => setFill(i, it, f.id)}>{f.name}</button>
    {/each}
  </div>
  {#if it.fill}<Swatches value={it.fill} label="Color" onpick={(fill) => change(i, { fill })} />{/if}
  {#if it.fill_to}
    <Swatches value={it.fill_to} label="The far color" onpick={(fill_to) => change(i, { fill_to })} />
    <SliderRow name="Direction" pos={(it.turn ?? 0) + 180} max={360} defaultPos={180} middle value="{it.turn ?? 0}°" chars={5} rest={!it.turn} oninput={(p) => change(i, { turn: p - 180 || undefined })} onreset={() => change(i, { turn: undefined })} />
  {/if}
  <SliderRow
    name="Border"
    pos={Math.round(Math.sqrt((it.line ?? 0) / THICK) * SLIDER_STEPS)}
    max={SLIDER_STEPS}
    value={lineText(it.line ?? 0)}
    chars={4}
    rest={!it.line}
    at={(p) => lineText(lineAt(p))}
    oninput={(p) => change(i, lineAt(p) ? { line: lineAt(p), line_color: it.line_color ?? '#161616' } : { line: undefined, line_color: undefined })}
  />
  {#if it.line && it.line_color}<Swatches value={it.line_color} label="The border's color" onpick={(line_color) => change(i, { line_color })} />{/if}
{/snippet}

<div class={['tray', { disabled }]} inert={disabled} bind:this={list}>
  <div class="adds">
    <span class="grow">Add</span>
    {#each SHAPES.map((s) => ({ ...s, on: arm === s.id })) as { id, name, Icon, on } (id)}
      <button class={['raised glow', { lit: on }]} aria-pressed={on} onclick={() => (arm = on ? null : id)} title={name} aria-label={name} {@attach tip}><Icon size={19} strokeWidth={1.75} /></button>
    {/each}
    <button class="raised glow" onclick={addText} title="Text" aria-label="Text" {@attach tip}><Type size={19} strokeWidth={1.75} /></button>
  </div>
  {#each rows.map((r) => ({ ...r, Icon: iconOf(r.it), name: itemName(r.it), mine: r.i === open && r.it.kind !== 'photo', shown: r.it.kind === 'photo' ? !lifted : !r.it.off })) as { it, i, Icon, name, mine, shown } (i)}
    <div class={['item', { hid: !shown, held: held === i }]} data-row={i}>
      <div class="head">
        <span class="grip" onpointerdown={(e) => lift(e, i)} role="presentation" title="Drag over or under"><GripVertical size={18} strokeWidth={1.75} /></span>
        <button class="name" onclick={() => (open = mine || it.kind === 'photo' ? null : i)} aria-expanded={it.kind === 'photo' ? undefined : mine}>
          <Icon size={18} strokeWidth={1.75} /><span>{name}</span>
        </button>
        {#if mine}
          <button class="icon danger" onclick={() => drop(i)} title="Delete" aria-label="Delete {name}" {@attach tip}><Trash2 size={18} strokeWidth={1.75} /></button>
        {/if}
        <button
          class={['raised hk', { lit: shown }]}
          role="switch"
          aria-checked={shown}
          aria-label="Show {name}"
          title={it.kind === 'photo' ? 'Lift the photo off for a look. Files always have it.' : 'Show it'}
          onclick={() => (it.kind === 'photo' ? (lifted = !lifted) : change(i, { off: it.off ? undefined : true }))}><i class="led"></i></button
        >
      </div>
      {#if mine && it.kind === 'text'}
        <div class="body"><TextCard text={it} color={it.color} onchange={(patch) => change(i, patch)} /></div>
      {:else if mine && it.kind === 'shape'}
        <div class="body">{@render shape(it, i)}</div>
      {/if}
    </div>
  {/each}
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
      <div class="body"><Swatches value={paper.color} label="Background" onpick={(color) => onpaper({ ...paper, color })} /></div>
    {/if}
  </div>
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

  .body {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    padding: 2px 14px 14px;
  }
</style>
