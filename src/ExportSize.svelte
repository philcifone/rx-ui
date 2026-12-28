<script lang="ts">
  // The Export sheet's Size (exportsize.ts): whole, for the web, or for a print, with
  // the dpi it is printed at. It says what comes out. For this file alone: the canvas
  // keeps the size it was given.
  import { FULL, made, printOf, SIZES, type Choice, type Print, type SizeId } from './exportsize';
  import { inchText, type Paper, type Size } from './paper';

  interface Props {
    /** The finished picture without its canvas, in pixels. */
    photo: Size;
    paper?: Paper;
    /** What the server is sent; undefined for the file as it is. */
    print: Print | undefined;
  }
  let { photo, paper, print = $bindable() }: Props = $props();

  let choice = $state<Choice>({ ...FULL });
  const now = $derived(printOf(choice, photo, paper));
  $effect.pre(() => {
    print = now;
  });
  const out = $derived(made(now, photo, paper));
  const prints = $derived(choice.id === 'other' || !!SIZES.find((s) => s.id === choice.id)?.paper);

  function side(i: 0 | 1, box: HTMLInputElement) {
    const v = parseFloat(box.value.replace(',', '.'));
    if (v > 0) choice.sides[i] = Math.min(100, Math.max(1, v));
    box.value = inchText(choice.sides[i]);
  }
  function dpi(box: HTMLInputElement) {
    const v = Math.round(parseFloat(box.value));
    if (v > 0) choice.dpi = Math.min(2400, Math.max(30, v));
    box.value = String(choice.dpi);
  }
</script>

<div class="line">
  <span class="grow">Size</span>
  <select value={choice.id} onchange={(e) => (choice.id = e.currentTarget.value as SizeId)} aria-label="Size">
    {#each SIZES as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
  </select>
</div>
{#if prints}
  <div class="line">
    {#if choice.id === 'other'}
      <input type="text" inputmode="decimal" value={inchText(choice.sides[0])} onchange={(e) => side(0, e.currentTarget)} onfocus={(e) => e.currentTarget.select()} aria-label="One side, in inches" autocomplete="off" />
      <span>x</span>
      <input type="text" inputmode="decimal" value={inchText(choice.sides[1])} onchange={(e) => side(1, e.currentTarget)} onfocus={(e) => e.currentTarget.select()} aria-label="The other side, in inches" autocomplete="off" />
      <span>in</span>
    {/if}
    <span class="grow"></span>
    <input type="text" inputmode="numeric" value={choice.dpi} onchange={(e) => dpi(e.currentTarget)} onfocus={(e) => e.currentTarget.select()} aria-label="Dots per inch" autocomplete="off" />
    <span>dpi</span>
  </div>
{/if}
<p class="dim">
  {out.px.w} x {out.px.h} pixels{#if prints && out.inches}, {inchText(out.inches.w)} x {inchText(out.inches.h)} in.
    {#if out.dpi! < choice.dpi - 1}Only {out.dpi} dpi: the photo has no more.{/if}
  {/if}
</p>

<style>
  .line {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
  }

  .grow {
    flex: 1;
  }

  /* 16 px, or iOS zooms the page to it. */
  input {
    width: 60px;
    min-width: 0;
    padding: 6px 2px;
    border: 0;
    border-radius: 8px;
    font: inherit;
    font-size: 16px;
    font-variant-numeric: tabular-nums;
    text-align: center;
    color: var(--fg);
    background: color-mix(in srgb, var(--track) var(--track-ink), transparent);
    box-shadow: var(--field);
  }

  p {
    margin: 0;
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
  }
</style>
