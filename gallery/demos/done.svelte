<script lang="ts">
  import DoneKey from '../../src/DoneKey.svelte';
  let times = $state(0);
</script>

<div class="card keys">
  <DoneKey title="Done" onclick={() => times++} />
  <DoneKey foot title="Done" onclick={() => times++} />
  <span class="dim">In a header, and in the bar at the foot</span>
</div>

<style>
  .card {
    --under: var(--card);
    padding: 12px 14px;
    border-radius: var(--radius-lg);
    background: var(--card);
    box-shadow: var(--raised-low);
  }
  .keys {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
</style>
