<script lang="ts">
  // The Export sheet's Size (exportsize.ts): whole, for a screen, for a print with the
  // dpi it is printed at, or a size of your own. It says what comes out. For this file
  // alone: the canvas keeps the size it was given.
  import { FULL, GROUPS, kept, LEAST, made, printOf, SIZES, type Choice, type Print, type SizeId } from './exportsize';
  import { inchText, type Paper, type Size } from './paper';

  interface Props {
    /** The finished picture without its canvas, in pixels. */
    photo: Size;
    paper?: Paper;
    /** What the server is sent; undefined for the file as it is. */
    print: Print | undefined;
    /** What a print's sides are in. */
    unit?: 'in' | 'cm';
    /** Where your own numbers are remembered on this device (localStorage). */
    keep?: string;
  }
  let { photo, paper, print = $bindable(), unit = 'in', keep }: Props = $props();

  function last(): Choice {
    try {
      return kept(keep && JSON.parse(localStorage.getItem(keep) ?? 'null'));
    } catch {
      return structuredClone(FULL);
    }
  }
  let choice = $state<Choice>(last());
  function remember() {
    try {
      if (keep) localStorage.setItem(keep, JSON.stringify(choice));
    } catch {
      // Private browsing: remembered for this visit only.
    }
  }

  const now = $derived(printOf(choice, photo, paper));
  $effect.pre(() => {
    print = now;
  });
  const out = $derived(made(now, photo, paper));
  const preset = $derived(SIZES.find((s) => s.id === choice.id));
  const prints = $derived(choice.id === 'other' || !!preset?.paper);
  /** More was asked for than there is. */
  const short = $derived(
    !now && (!!preset?.px || (choice.id === 'pixels' && choice.box.some((v) => v !== null))) && choice.id !== 'full',
  );

  /** The number in a box, held to its limits; null when there is none. */
  const read = (box: HTMLInputElement, lo: number, hi: number) => {
    const v = parseFloat(box.value.replace(',', '.'));
    return v > 0 ? Math.min(hi, Math.max(lo, v)) : null;
  };
  function side(i: 0 | 1, box: HTMLInputElement) {
    const v = read(box, unit === 'cm' ? 2.54 : 1, unit === 'cm' ? 254 : 100);
    if (v) choice.sides[i] = unit === 'cm' ? v / 2.54 : v;
    box.value = inchText(choice.sides[i], unit);
    remember();
  }
  function dpi(box: HTMLInputElement) {
    choice.dpi = Math.round(read(box, 30, 2400) ?? choice.dpi);
    box.value = String(choice.dpi);
    remember();
  }
  function pixels(i: 0 | 1, box: HTMLInputElement) {
    const v = read(box, LEAST, 1e5);
    choice.box[i] = v && Math.round(v);
    box.value = String(choice.box[i] ?? '');
    remember();
  }
  function percent(box: HTMLInputElement) {
    choice.percent = read(box, 1, 100) ?? choice.percent;
    box.value = String(choice.percent);
    remember();
  }
</script>

{#snippet field(value: string | number, label: string, mode: 'decimal' | 'numeric', set: (box: HTMLInputElement) => void, empty = '')}
  <input
    type="text"
    inputmode={mode}
    {value}
    placeholder={empty}
    onchange={(e) => set(e.currentTarget)}
    onfocus={(e) => e.currentTarget.select()}
    aria-label={label}
    autocomplete="off"
  />
{/snippet}

<div class="line">
  <span class="grow">Size</span>
  <select value={choice.id} onchange={(e) => (choice.id = e.currentTarget.value as SizeId)} aria-label="Size">
    {#each GROUPS as g (g.name)}
      {#if g.name}
        <optgroup label={g.name}>{#each g.sizes as s (s.id)}<option value={s.id}>{s.name}</option>{/each}</optgroup>
      {:else}{#each g.sizes as s (s.id)}<option value={s.id}>{s.name}</option>{/each}{/if}
    {/each}
  </select>
</div>
{#if prints}
  <div class="line">
    {#if choice.id === 'other'}
      {@render field(inchText(choice.sides[0], unit), 'One side', 'decimal', (b) => side(0, b))}
      <span>x</span>
      {@render field(inchText(choice.sides[1], unit), 'The other side', 'decimal', (b) => side(1, b))}
      <span>{unit}</span>
    {/if}
    <span class="grow"></span>
    {@render field(choice.dpi, 'Dots per inch', 'numeric', dpi)}
    <span>dpi</span>
  </div>
{:else if choice.id === 'pixels'}
  <div class="line">
    <span class="grow dim">At most</span>
    {@render field(choice.box[0] ?? '', 'Width, in pixels', 'numeric', (b) => pixels(0, b), 'width')}
    <span>x</span>
    {@render field(choice.box[1] ?? '', 'Height, in pixels', 'numeric', (b) => pixels(1, b), 'height')}
    <span>px</span>
  </div>
{:else if choice.id === 'percent'}
  <div class="line">
    <span class="grow dim">Of the full size</span>
    {@render field(choice.percent, 'Percent', 'decimal', percent)}
    <span>%</span>
  </div>
{/if}
<p class="dim" role="status">
  {out.px.w} x {out.px.h} pixels{#if prints && out.inches}, {inchText(out.inches.w, unit)} x {inchText(out.inches.h, unit)} {unit}.
    {#if out.dpi! < choice.dpi - 1}Only {out.dpi} dpi: the photo has no more.{/if}
  {:else if short}: the photo has no more.{/if}
</p>

<style>
  .line {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
  }

  .line + .line {
    margin-top: 6px;
  }

  .grow {
    flex: 1;
  }

  /* 16 px, or iOS zooms the page to it. */
  input {
    width: 64px;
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

  input::placeholder {
    color: var(--fg-dim);
    font-size: 0.9rem;
  }

  p {
    margin: 0;
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
  }
</style>
