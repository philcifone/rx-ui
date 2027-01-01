<script lang="ts">
  import ChannelLed from '../../src/ChannelLed.svelte';
  const CHANNELS = ['rgb', 'red', 'green', 'blue'] as const;
  let at = $state<(typeof CHANNELS)[number]>('red');
  let set = $state(['red', 'blue']);
</script>

<div class="card">
  <div class="segmented" role="radiogroup" aria-label="Channel">
    {#each CHANNELS as c (c)}
      <button role="radio" aria-checked={at === c} aria-label={c} class={{ on: at === c }} onclick={() => (at = c)}><ChannelLed channel={c} lit={set.includes(c)} /></button>
    {/each}
  </div>
</div>

<style>
  .card {
    --under: var(--card);
    padding: 12px 14px;
    border-radius: var(--radius-lg);
    background: var(--card);
    box-shadow: var(--raised-low);
  }
</style>
