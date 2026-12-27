<script lang="ts">
  // Masks: the setlist's named masks, over the steps. A tile for each, with how
  // many steps use it; a tap opens it, where it is changed for all of them. It
  // is here once there is one, and folds to its header.
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import Plus from '@lucide/svelte/icons/plus';
  import VenetianMask from '@lucide/svelte/icons/venetian-mask';
  import { tip } from './hold';
  import { useOf } from './lists';
  import MaskAdd from './MaskAdd.svelte';
  import type { MaskHost } from './maskhost';
  import MaskThumb from './MaskThumb.svelte';
  import { usedBy } from './mask';
  import { STEPS, type Noun } from './words';

  interface Props {
    host: MaskHost;
    /** There is a photo to draw on. */
    usable?: boolean;
    /** What steps are called here. */
    words?: Noun;
  }
  let { host, usable = true, words = STEPS }: Props = $props();

  const tiles = $derived(
    (host.maskLists.masks ?? []).flatMap((m, i) =>
      m.op?.length ? [{ n: i + 1, m, use: useOf(i + 1, [...host.maskUsers], host.maskLists) }] : [],
    ),
  );
  const open = $derived(host.tool.list);
  let adding = $state(false);
</script>

{#if tiles.length}
  <section class="masks" aria-label="Masks">
    <div class="head">
      <button class="fold" onclick={() => host.setTool({ list: !open })} aria-expanded={open} title={open ? 'Fold' : 'Unfold'}>
        <VenetianMask size={18} strokeWidth={1.75} />
        <span class="serif">Masks</span>
        <span class="dim count">{tiles.length}</span>
        <!-- At the end of the row, open or not: the plus comes in before it. -->
        <span class={['turn', { open }]}><ChevronDown size={17} strokeWidth={1.75} /></span>
      </button>
      {#if open}
        <button class="icon plus" onclick={() => (adding = !adding)} disabled={!usable} aria-expanded={adding} title="New mask" aria-label="New mask" {@attach tip}>
          <Plus size={18} strokeWidth={1.75} />
        </button>
      {/if}
    </div>
    {#if open}
      {#if adding}
        <MaskAdd
          {host}
          label="New mask"
          paste={false}
          disabled={!usable}
          onadd={(start) => {
            adding = false;
            host.newMask(start);
          }}
        />
      {/if}
      <div class="tiles">
        {#each tiles as { n, m, use } (n)}
          <button class="button tile" onclick={() => host.editMask(n)} disabled={!usable} title="Change this mask">
            <MaskThumb {host} op={m.op ?? []} invert={m.invert} />
            <span class="name">{m.name}</span>
            <span class="dim use">{usedBy(use, words)}</span>
          </button>
        {/each}
      </div>
    {/if}
  </section>
{/if}

<style>
  .masks {
    --under: var(--card);
    background: var(--card);
    box-shadow: var(--raised-low);
    border-radius: var(--radius-lg);
    padding: 4px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .head {
    position: relative;
  }

  /* Over the fold button, which is the whole row, clear of its chevron. */
  .plus {
    position: absolute;
    right: 27px;
    top: 50%;
    translate: 0 -50%;
    border-radius: var(--radius);
  }

  .fold {
    width: 100%;
    min-height: 40px;
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 8px;
    padding: 0;
    background: none;
    border: none;
    color: inherit;
  }
  /* As the steps' headers: the card is the key, not this row of it. */
  .fold:hover:not(:disabled) {
    background: none;
  }

  .fold > :global(svg) {
    color: var(--accent);
  }

  .count {
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
  }

  .turn {
    display: inline-flex;
    margin-left: auto;
    transition: rotate 0.15s;
  }

  .turn.open {
    rotate: 180deg;
  }

  .tiles {
    display: flex;
    gap: 9px;
    overflow-x: auto;
    scrollbar-width: none;
    /* Room for the keys' sides, inside what is clipped. */
    margin: -2px -12px 0;
    padding: 2px 12px 10px;
  }

  .tile {
    flex: none;
    flex-direction: column;
    gap: 3px;
    width: 92px;
    padding: 7px 6px;
    font-size: 0.8rem;
    line-height: 1.25;
  }

  .tile :global(canvas) {
    margin-bottom: 2px;
  }

  .name,
  .use {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .use {
    font-size: 0.72rem;
    font-weight: 400;
  }
</style>
