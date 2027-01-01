<script lang="ts">
  // A part of a CategoryCard: a small label, what it is about behind a tiny (i), and
  // its rows. A card with one part and nothing to explain needs no label.
  import type { Snippet } from 'svelte';
  import InfoKey from './InfoKey.svelte';

  interface Props {
    label?: string;
    about?: string;
    children: Snippet;
  }
  let { label, about, children }: Props = $props();
  let open = $state(false);
</script>

<div class="part">
  {#if label}
    <div class="head">
      <h4 class="section-label">{label}</h4>
      {#if about}<InfoKey bind:open name={label} />{/if}
    </div>
    {#if open}<p class="dim">{about}</p>{/if}
  {/if}
  {@render children()}
</div>

<style>
  .part {
    margin-top: 10px;
  }

  .head {
    display: flex;
    align-items: center;
    gap: 7px;
    min-height: 22px;
  }

  p {
    margin: 2px 0 6px;
    font-size: 0.85rem;
    line-height: 1.4;
  }
</style>
