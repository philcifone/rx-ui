<script lang="ts">
  // The canvas's size. Closed, one key that says it. Opened: the image's inches, its
  // border and the canvas they make, each to be typed, with the dpi and its lock, and
  // the ratios; the frame on the stage can be pulled only then. X puts the size back
  // as it was, Set keeps it.
  //
  // A size typed for the image keeps the border's inches, and a border typed keeps
  // the image's: the canvas follows. A size typed for the canvas fits the image in it.
  //
  // The lock: closed, the inches hold, and another dpi means more or fewer pixels
  // in the file (a large photo made small for a print). Open, the pixels hold and
  // the dpi says how large they print. Inches typed close it.
  import Frame from '@lucide/svelte/icons/frame';
  import Lock from '@lucide/svelte/icons/lock';
  import LockOpen from '@lucide/svelte/icons/lock-open';
  import { tip } from './hold';
  import { hoverScroll } from './hoverscroll';
  import { borderInches, DPI, fileSize, inchText, inchesOf, locked, onPaper, perInch, photoInches, printDpi, shaped, withBorder, withPhoto, type Paper, type Size } from './paper';
  import XMark from './XMark.svelte';

  type Ratio = 'even' | [number, number] | null;
  interface Props {
    paper: Paper;
    photo: Size;
    onpaper: (p: Paper) => void;
    sizing: boolean;
    ratio: Ratio;
    unit: 'in' | 'cm';
    onunit: (u: 'in' | 'cm') => void;
  }
  let { paper, photo, onpaper, sizing = $bindable(), ratio = $bindable(), unit, onunit }: Props = $props();

  const inches = $derived(inchesOf(paper, photo));
  const image = $derived(photoInches(paper, photo));
  const border = $derived(borderInches(paper, photo));
  const lit = $derived(paper.border.some((b) => b > 0) || !!paper.inches);
  const dpi = $derived(Math.round(paper.dpi ?? DPI));
  const real = $derived(Math.round(printDpi(paper, photo)));
  const file = $derived(fileSize(paper, photo));
  const num = (v: number) => inchText(v, unit);

  let was: { paper: Paper; ratio: Ratio } | null = null;
  // However it was opened: a canvas without a border yet starts so.
  $effect.pre(() => {
    if (sizing) was ??= { paper: $state.snapshot(paper) as Paper, ratio };
    else was = null;
  });
  function back() {
    if (was) {
      onpaper(was.paper);
      ratio = was.ratio;
    }
    sizing = false;
  }

  const RATIOS: { name: string; r: Ratio }[] = [
    { name: 'Free', r: null },
    { name: 'Even', r: 'even' },
    { name: '1:1', r: [1, 1] },
    { name: '5:4', r: [5, 4] },
    { name: '4:3', r: [4, 3] },
    { name: '3:2', r: [3, 2] },
    { name: '7:5', r: [7, 5] },
  ];
  function pick(r: Ratio) {
    ratio = r;
    if (r) onpaper(shaped(paper, photo, r));
  }
  /** A number typed; what is no number is put back. */
  type Field = 'w' | 'h' | 'dpi' | 'image w' | 'image h' | 'border';
  const shown = (what: Field): string => {
    if (what === 'dpi') return String(dpi);
    if (what === 'border') return border === null ? '' : num(border);
    return num(what === 'w' || what === 'h' ? inches[what] : image[what === 'image w' ? 'w' : 'h']);
  };
  function typed(box: HTMLInputElement, what: Field) {
    const v = parseFloat(box.value.replace(',', '.'));
    const side = Math.min(200, Math.max(0.5, unit === 'cm' ? v / 2.54 : v));
    // The number it already shows is no change.
    if (box.value === shown(what)) return;
    if (what === 'border') {
      if (v >= 0) {
        ratio = null;
        onpaper(withBorder(paper, photo, Math.min(100, unit === 'cm' ? v / 2.54 : v)));
      }
    } else if (v > 0 && what === 'dpi') onpaper({ ...paper, dpi: Math.min(2400, Math.max(30, Math.round(v))) });
    else if (v > 0 && (what === 'image w' || what === 'image h')) onpaper(withPhoto(paper, photo, what === 'image w' ? 'w' : 'h', side));
    else if (v > 0) {
      ratio = null;
      onpaper(onPaper(paper, photo, what === 'w' ? side : inches.w, what === 'h' ? side : inches.h));
    }
    box.value = shown(what);
  }
  const enter = (e: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
    if (e.key !== 'Enter') return;
    e.stopPropagation();
    e.currentTarget.blur();
  };
</script>

{#snippet field(what: Field, label: string)}
  <input type="text" inputmode={what === 'dpi' ? 'numeric' : 'decimal'} value={shown(what)} placeholder={what === 'border' ? 'uneven' : undefined} aria-label={label} onfocus={(e) => e.currentTarget.select()} onchange={(e) => typed(e.currentTarget, what)} onkeydown={enter} autocomplete="off" spellcheck="false" />
{/snippet}

{#if sizing}
  <div class="size">
    <b>Image</b>{@render field('image w', 'Image width')}<span>x</span>{@render field('image h', 'Image height')}
    <span class="grow"></span>
    <b class="own">Border</b>{@render field('border', 'Border')}
    <button class="plain unit" onclick={() => onunit(unit === 'in' ? 'cm' : 'in')} title="Inches or centimeters">{unit}</button>
  </div>
  <div class="size">
    <b>Canvas</b>{@render field('w', 'Canvas width')}<span>x</span>{@render field('h', 'Canvas height')}
    <span class="grow"></span>
    <button
      class={['raised glow lock', { lit: paper.inches }]}
      aria-pressed={!!paper.inches}
      onclick={() => onpaper(locked(paper, photo, !paper.inches))}
      title={paper.inches ? 'The print size holds: the dpi sets the pixels' : 'The pixels hold: the dpi sets the print size'}
      aria-label="Lock the print size"
      {@attach tip}
    >
      {#if paper.inches}<Lock size={17} strokeWidth={1.75} />{:else}<LockOpen size={17} strokeWidth={1.75} />{/if}
    </button>
    {@render field('dpi', 'Dots per inch')}<span class="end">dpi</span>
  </div>
  <div class="ratios" {@attach hoverScroll}>
    <div class="segmented" role="radiogroup" aria-label="Ratio">
      {#each RATIOS.map((r) => ({ ...r, on: String(ratio) === String(r.r) })) as r (r.name)}
        <button role="radio" aria-checked={r.on} class={{ on: r.on }} onclick={() => pick(r.r)}>{r.name}</button>
      {/each}
    </div>
  </div>
  <div class="size">
    <button class="icon" onclick={back} aria-label="Put the size back" title="Put the size back"><XMark size={18} /></button>
    <span class="grow dim note">
      {file.w}x{file.h}{#if real < dpi - 1}, only {real} dpi: the photo has no more{/if}
    </span>
    <button class="button primary" onclick={() => (sizing = false)}>Set</button>
  </div>
{:else}
  <button class={['raised glow opens key', { lit }]} onclick={() => (sizing = true)}>
    <Frame size={18} strokeWidth={1.75} /><b>Size</b><span class="grow"></span>
    <span class="dim">{num(inches.w)} x {num(inches.h)} {unit}, {Math.round(paper.inches ? real : perInch(paper, photo))} dpi</span>
  </button>
{/if}

<style>
  .size {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.95rem;
  }

  /* The two rows' sizes stand under each other, and their ends too. */
  .size b {
    flex: none;
    width: 54px;
    font-weight: 500;
  }

  .size .own {
    width: auto;
  }

  .unit,
  .end {
    flex: none;
    width: 32px;
    text-align: center;
  }

  input::placeholder {
    font-size: 0.8rem;
  }

  /* 16 px, or iOS zooms the page to it. */
  input {
    width: 52px;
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

  .unit {
    min-width: 32px;
    min-height: 36px;
    padding: 0;
    color: var(--accent);
    font-weight: 600;
  }

  .grow {
    flex: 1;
  }

  .note {
    font-size: 0.85rem;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }

  .lock {
    display: grid;
    place-items: center;
    width: 40px;
    height: 34px;
    min-height: 0;
    padding: 0;
  }

  .ratios {
    display: flex;
    gap: 10px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .ratios .segmented {
    flex: 1 0 auto;
  }

  .ratios button {
    padding: 0 10px;
    font-size: 0.85rem;
    white-space: nowrap;
  }

  .key {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 44px;
    padding: 0 14px;
    font-variant-numeric: tabular-nums;
  }

  .key b {
    font-weight: 500;
  }
</style>
