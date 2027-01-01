<script lang="ts">
  // One category of a page of settings: a card headed in the heading face, with its
  // icon, and everything that belongs to it under that (CategoryPart for each part).
  import type { Component, Snippet } from 'svelte';

  interface Props {
    /** As in CategoryPage's list. */
    id: string;
    name: string;
    Icon: Component<{ size?: number; strokeWidth?: number }>;
    children: Snippet;
  }
  let { id, name, Icon, children }: Props = $props();
  const uid = $props.id();
</script>

<section class="category" data-category={id} aria-labelledby={uid}>
  <h3 class="serif" id={uid}><Icon size={22} strokeWidth={1.75} />{name}</h3>
  {@render children()}
</section>

<style>
  .category {
    --under: var(--card);
    padding: 12px 14px 8px;
    border-radius: var(--radius-lg);
    background: var(--card);
    box-shadow: var(--raised-low);
  }

  h3 {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    font-size: 1.3rem;
    font-weight: 400;
  }

  h3 > :global(svg) {
    flex: none;
    color: var(--accent);
  }
</style>
