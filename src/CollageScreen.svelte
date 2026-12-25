<script lang="ts">
  // Placing a Collage's copies takes the steps' place in the panel, as the
  // mask screen does. A chip for each copy, in the order they lie (the last on
  // top), and + for another. What a copy can do is on the photo, beside it
  // (CollageStage). The Cutout key leads back to the outline.
  import Plus from '@lucide/svelte/icons/plus';
  import Scissors from '@lucide/svelte/icons/scissors';
  import { MAX_COPIES, addCopy } from './collage';
  import type { CollageHost } from './collagehost';
  import DoneKey from './DoneKey.svelte';

  interface Props {
    host: CollageHost;
    /** The step's name. */
    name: string;
    /** In a phone's bottom sheet. */
    sheet?: boolean;
  }
  let { host, name, sheet = false }: Props = $props();

  const copies = $derived(host.piece?.copy ?? []);
  const cut = $derived(host.cutout === 'empty' ? null : host.cutout);

  // The chip of the copy in hand stays in sight.
  let strip = $state<HTMLElement>();
  $effect(() => {
    void [host.activeCopy, copies.length];
    strip?.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
</script>

<div class={['screen', { sheet }]} role="group" aria-label="Copies">
  <div class="head lip">
    <h3 class="title serif">{name}</h3>
    <button class="button outline" onclick={() => host.placing && host.editOutline(host.placing)} title="Change the outline">
      <Scissors size={16} strokeWidth={1.75} /> Cutout
    </button>
    <DoneKey title="Done placing (Enter)" onclick={() => host.stopPlacing()} />
  </div>
  <div class="copies scroll-well">
    {#if host.cutout === 'empty'}
      <p class="note dim">Nothing is cut out yet.</p>
    {:else}
      <div class="strip" bind:this={strip} aria-label="Copies">
        {#each copies as c, i (i)}
          <button class={['button chip', { on: i === host.activeCopy }]} aria-pressed={i === host.activeCopy} aria-label="Copy {i + 1}" onclick={() => (host.activeCopy = i)}>
            <span class="thumb">{#if cut}<img src={cut.url} alt="" style:transform="rotate({c.angle ?? 0}deg) scaleX({c.flip ? -1 : 1})" />{/if}</span>
            {i + 1}
          </button>
        {/each}
        <button class="button chip add" onclick={() => addCopy(host)} disabled={!cut || copies.length >= MAX_COPIES} aria-label="Another copy" title="Another copy">
          <Plus size={18} strokeWidth={1.75} />
        </button>
      </div>
      {#if cut && !copies.length}<p class="note dim">No copies. Tap + for one, or drag one out of the original.</p>{/if}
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

  .outline {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 34px;
    padding: 3px 12px;
  }

  .copies {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 12px var(--pad) calc(var(--pad) + env(safe-area-inset-bottom));
  }

  .strip {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  /* A phone's panel is short: one row, which scrolls. */
  .sheet .strip {
    flex-wrap: nowrap;
    overflow-x: auto;
    margin: -4px calc(-1 * var(--pad));
    padding: 4px var(--pad) 8px;
    scrollbar-width: none;
  }

  .chip {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    padding: 3px 12px 3px 6px;
    font-variant-numeric: tabular-nums;
  }
  .chip.on {
    --under: color-mix(in srgb, var(--accent) 22%, var(--card));
    background: var(--under);
    color: var(--accent);
  }
  .add {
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
