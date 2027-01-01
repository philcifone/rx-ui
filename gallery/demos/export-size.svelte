<script lang="ts">
  import ExportSize from '../../src/ExportSize.svelte';
  import type { Print } from '../../src/exportsize';

  let print = $state<Print>();
</script>

<div class="card"><ExportSize photo={{ w: 7728, h: 5152 }} bind:print /></div>

<style>
  .card {
    --under: var(--card);
    padding: 12px 14px;
    border-radius: var(--radius-lg);
    background: var(--card);
    box-shadow: var(--raised-low);
  }
</style>
