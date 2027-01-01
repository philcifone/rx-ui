<script lang="ts">
  let place = $state('This device');
</script>

<div class="card">
  <div class="segmented" role="radiogroup" aria-label="Save to">
    {#each ['This device', 'The server'] as p (p)}
      <button role="radio" aria-checked={place === p} class={{ on: place === p }} onclick={() => (place = p)}>{p}</button>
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
