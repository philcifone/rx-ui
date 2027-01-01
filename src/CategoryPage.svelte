<script lang="ts">
  // A long page of settings in categories: the cards (CategoryCard) one under the
  // other, and a way to jump to each that also shows where you are. On a phone a row
  // of their icons over the page, on a desktop a list of their names beside it.
  // It fills the window under its head: give the dialog `display: flex` in a column.
  import type { Component, Snippet } from 'svelte';

  export interface Category {
    id: string;
    name: string;
    Icon: Component<{ size?: number; strokeWidth?: number }>;
  }
  interface Props {
    categories: Category[];
    children: Snippet;
  }
  let { categories, children }: Props = $props();

  let page = $state<HTMLElement>();
  let seen = $state('');
  const here = $derived(categories.some((c) => c.id === seen) ? seen : categories[0]?.id);

  const cards = () => [...(page?.querySelectorAll<HTMLElement>('[data-category]') ?? [])];
  /** Its distance down the page, wherever the page is scrolled to. */
  const top = (el: HTMLElement) => el.getBoundingClientRect().top - page!.getBoundingClientRect().top + page!.scrollTop;

  /** Going somewhere: the key stays on where, past the cards on the way. */
  let going: string | null = null;
  let arrived: ReturnType<typeof setTimeout> | undefined;

  function scrolled() {
    if (!page) return;
    clearTimeout(arrived);
    arrived = setTimeout(() => (going = null), 150);
    if (going) return;
    // At the foot, the last one: it may be too short to reach the top.
    const end = page.scrollTop > 0 && page.scrollTop + page.clientHeight >= page.scrollHeight - 2;
    const past = cards().filter((c) => end || top(c) <= page!.scrollTop + 60);
    seen = past.at(-1)?.dataset.category ?? '';
  }

  function go(id: string) {
    const card = cards().find((c) => c.dataset.category === id);
    if (!page || !card) return;
    going = seen = id;
    clearTimeout(arrived);
    arrived = setTimeout(() => (going = null), 150);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    page.scrollTo({ top: top(card) - 10, behavior: still ? 'instant' : 'smooth' });
  }

  /** Back to the first, as when the window opens. */
  export function start(): void {
    going = null;
    seen = '';
    page?.scrollTo({ top: 0, behavior: 'instant' });
  }
</script>

<div class="categories">
  <nav class="row" aria-label="Categories">
    <div class="segmented">
      {#each categories as { id, name, Icon } (id)}
        <button class={{ on: id === here }} aria-current={id === here ? 'true' : undefined} aria-label={name} title={name} onclick={() => go(id)}>
          <Icon size={20} strokeWidth={1.75} />
        </button>
      {/each}
    </div>
  </nav>
  <nav class="list" aria-label="Categories">
    {#each categories as { id, name, Icon } (id)}
      <button class={{ here: id === here }} aria-current={id === here ? 'true' : undefined} onclick={() => go(id)}>
        <Icon size={20} strokeWidth={1.75} /><span class="serif">{name}</span>
      </button>
    {/each}
  </nav>
  <div class="page scroll-well" bind:this={page} onscroll={scrolled}>{@render children()}</div>
</div>

<style>
  .categories {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .row {
    flex: none;
    padding: 8px var(--pad);
    border-bottom: var(--hairline);
    --under: var(--card);
  }

  .row button {
    display: grid;
    place-items: center;
    min-height: 38px;
    padding: 0;
  }

  .row .on {
    color: var(--accent);
  }

  .list {
    display: none;
  }

  .page {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 12px var(--pad) 24px;
  }

  .page > :global(*) {
    flex: none;
  }

  @media (min-width: 761px) {
    .categories {
      flex-direction: row;
    }

    .row {
      display: none;
    }

    .list {
      flex: none;
      display: flex;
      flex-direction: column;
      gap: 3px;
      width: 240px;
      padding: 12px 10px;
      border-right: var(--hairline);
    }

    .list button {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 42px;
      padding: 0 12px;
      border-radius: var(--radius, 8px);
      text-align: left;
    }

    .list button > :global(svg) {
      flex: none;
      color: var(--accent);
    }

    /* Held in, as a flat key is. */
    .list .here {
      background: var(--held, var(--fill-strong));
      box-shadow: var(--held-shade, none);
    }
  }
</style>
