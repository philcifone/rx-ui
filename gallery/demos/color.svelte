<script lang="ts">
  import Swatches from '../../src/Swatches.svelte';
  let color = $state('#ffffff');
</script>

<div class="card"><Swatches value={color} label="Border" onpick={(c) => (color = c)} /></div>

<style>
  .card {
    --under: var(--card);
    padding: 12px 14px;
    border-radius: var(--radius-lg);
    background: var(--card);
    box-shadow: var(--raised-low);
  }
</style>
