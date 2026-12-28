<script lang="ts">
  // Choosing a font, on one row: a card for each kind of font, and in the same
  // row, once one is tapped, that kind's fonts, with a key to go back. A font's
  // key is its name, set in it. The names come from the server as outlines
  // (letters.ts), so no font file does.
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import { tick } from 'svelte';
  import { hoverScroll } from './hoverscroll';
  import { UNITS, letters, type Font, type Sketch } from './letters';

  interface Props {
    /** The font's id. */
    value: string;
    onpick: (id: string) => void;
  }
  let { value, onpick }: Props = $props();

  $effect(() => letters.loadFonts());
  const fonts = $derived(letters.fonts);
  const own = $derived(fonts.find((f) => f.id === value));
  const kinds = $derived(
    [...new Set(fonts.map((f) => f.kind))].map((kind) => {
      const of = fonts.filter((f) => f.kind === kind);
      const mine = own?.kind === kind;
      // The kind's name, in the font in use if it is of this kind.
      const face = mine ? own! : of[0];
      return { kind, mine, name: mine ? own!.name : `${of.length} fonts`, sketch: letters.of({ words: kind, font: face.id, size: 0.1, at: [0, 0], width: 8 })?.sketch };
    }),
  );

  let open = $state<string | null>(null);
  const shown = $derived<Font[]>(open ? fonts.filter((f) => f.kind === open) : []);

  let row = $state<HTMLElement>();
  async function go(kind: string | null) {
    const was = open;
    open = kind;
    await tick();
    // In: the font in use; out: the kind it was in.
    row?.scrollTo({ left: 0 });
    row?.querySelector(kind ? '.on' : `[data-kind="${was}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
</script>

{#snippet drawn(s: Sketch, size: number)}
  <svg viewBox="0 0 {s.width * UNITS} {s.height * UNITS}" style:width="{s.width * size}px" style:height="{s.height * size}px" aria-hidden="true"><path d={s.path} /></svg>
{/snippet}

<div class="faces" role="group" aria-label="Font" bind:this={row} {@attach hoverScroll}>
  {#if open}
    <button class="raised back" onclick={() => go(null)} title="All kinds of fonts" aria-label="All kinds of fonts"><ChevronLeft size={20} strokeWidth={1.75} /></button>
    {#each shown as f (f.id)}
      <button class={['raised', { on: f.id === value }]} aria-pressed={f.id === value} aria-label={f.name} onclick={() => onpick(f.id)}>
        {@render drawn(f.sketch, 19)}
      </button>
    {/each}
  {:else}
    {#each kinds as k (k.kind)}
      <button class={['raised kind', { on: k.mine }]} data-kind={k.kind} onclick={() => go(k.kind)} aria-label="{k.kind}: {k.name}">
        {#if k.sketch}{@render drawn(k.sketch, 18)}{:else}<span>{k.kind}</span>{/if}
        <small>{k.name}</small>
      </button>
    {/each}
  {/if}
</div>

<style>
  /* It scrolls, with room for the keys' sides inside what is clipped. */
  .faces {
    display: flex;
    gap: 8px;
    min-height: 68px;
    margin: 0 calc(var(--face-bleed, 4px) * -1);
    padding: 2px var(--face-bleed, 4px) 8px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .raised {
    flex: none;
    display: grid;
    align-content: center;
    justify-items: center;
    height: 58px;
    padding: 0 14px;
    border: 0;
    background: none;
    color: var(--fg);
  }

  .kind {
    min-width: 96px;
    padding: 0 8px;
  }

  .back {
    min-width: 44px;
    padding: 0;
    color: var(--accent);
  }

  .on {
    --face: color-mix(in srgb, var(--accent) 22%, var(--key));
  }

  svg {
    display: block;
    overflow: visible;
    fill: currentColor;
  }

  small {
    font-size: 0.7rem;
    color: var(--fg-dim);
    white-space: nowrap;
  }

  .on small {
    color: var(--accent);
  }
</style>
