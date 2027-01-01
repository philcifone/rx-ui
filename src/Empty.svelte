<script lang="ts">
  // A whole page with nothing on it: an icon, a sentence, and the key that helps, if
  // one does, in the middle. It is not an error. A list or a panel keeps one small
  // gray line.
  import type { Component, Snippet } from 'svelte';

  interface Props {
    Icon: Component<{ size?: number; strokeWidth?: number }>;
    children: Snippet;
    action?: { name: string; act: () => void };
  }
  let { Icon, children, action }: Props = $props();
</script>

<div class="empty">
  <span class="mark" aria-hidden="true"><Icon size={32} strokeWidth={1.5} /></span>
  <p>{@render children()}</p>
  {#if action}<button class="button" onclick={action.act}>{action.name}</button>{/if}
</div>

<style>
  .empty {
    --under: var(--stage, var(--bg));
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    min-height: min(340px, 60dvh);
    padding: 24px;
    color: var(--stage-fg, var(--fg));
    text-align: center;
  }

  .mark {
    display: grid;
    opacity: 0.5;
  }

  p {
    margin: 0;
    max-width: 34ch;
    line-height: 1.4;
  }
</style>
