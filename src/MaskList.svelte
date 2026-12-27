<script lang="ts">
  // Masks: every mask the photo has, over the steps. A tile for each, with how
  // many steps use it; a tap opens it, where it is changed for all of them.
  // Those in use come first, then the newest. The app's mask key shows and hides
  // the card, so it has no heading of its own; with no masks yet it holds the
  // tools to make one.
  import Plus from '@lucide/svelte/icons/plus';
  import { hoverScroll } from './hoverscroll';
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
    (host.maskLists.masks ?? [])
      .flatMap((m, i) => (m.op?.length ? [{ n: i + 1, m, use: useOf(i + 1, [...host.maskUsers], host.maskLists) }] : []))
      .sort((a, b) => Number(b.use.any) - Number(a.use.any) || b.n - a.n),
  );
  let adding = $state(false);
</script>

{#if host.maskListOpen}
  <section class="masks" aria-label="Masks">
    {#if tiles.length}
      <div class="tiles" {@attach hoverScroll}>
        <button class="button tile new" onclick={() => (adding = !adding)} disabled={!usable} aria-expanded={adding} title="New mask, for no step yet">
          <span class={['plus', { open: adding }]}><Plus size={22} strokeWidth={1.75} /></span>
          <span class="name">New</span>
        </button>
        {#each tiles as { n, m, use } (n)}
          <button class="button tile" onclick={() => host.editMask(n)} disabled={!usable} title="Change {m.name}">
            <MaskThumb {host} op={m.op ?? []} invert={m.invert} />
            <span class="name">{m.name}</span>
            <span class="dim use">{usedBy(use, words)}</span>
          </button>
        {/each}
      </div>
    {/if}
    {#if adding || !tiles.length}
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
  </section>
{/if}

<style>
  .masks {
    --under: var(--card);
    background: var(--card);
    box-shadow: var(--raised-low);
    border-radius: var(--radius-lg);
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .tiles {
    display: flex;
    gap: 9px;
    overflow-x: auto;
    scrollbar-width: none;
    /* Room for the keys' sides, inside what is clipped. */
    margin: -2px -12px -4px;
    padding: 2px 12px 6px;
  }

  .new {
    width: 58px;
  }

  .plus {
    flex: 1;
    display: grid;
    place-items: center;
    color: var(--accent);
  }

  .plus > :global(svg) {
    transition: rotate 0.15s;
  }

  .plus.open > :global(svg) {
    rotate: 45deg;
  }

  .tile:not(.new) {
    width: 92px;
  }

  .tile {
    flex: none;
    flex-direction: column;
    gap: 3px;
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
