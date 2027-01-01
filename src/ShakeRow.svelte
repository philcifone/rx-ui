<script lang="ts">
  // Shake: random settings for one step. On a row of its own at the top of
  // the settings it changes, at the right; not on the card's header, where
  // it was easy to bump.
  import Shuffle from '@lucide/svelte/icons/shuffle';

  let { title, onclick }: { title: string; onclick: () => void } = $props();
</script>

<div class="shake-row">
  <button class="plain" {onclick} {title} aria-label="Shake settings">
    <Shuffle size={16} strokeWidth={1.75} /> Shake
  </button>
</div>

<style>
  .shake-row {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    margin: -4px 0 2px;
  }

  .plain {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.9rem;
    min-height: 34px;
  }
</style>
