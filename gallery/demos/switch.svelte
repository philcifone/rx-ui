<script lang="ts">
  import SwitchKey from '../../src/SwitchKey.svelte';
  let on = $state(true);
  let off = $state(false);
</script>

<div class="card">
  <label class="row">Show file names <SwitchKey {on} label="Show file names" onclick={() => (on = !on)} /></label>
  <label class="row">Include location <SwitchKey on={off} label="Include location" onclick={() => (off = !off)} /></label>
  <div class="row"><span class="dim">Not for this format</span> <SwitchKey on={false} disabled label="Not for this format" onclick={() => {}} /></div>
</div>

<style>
  .card {
    --under: var(--card);
    padding: 12px 14px;
    border-radius: var(--radius-lg);
    background: var(--card);
    box-shadow: var(--raised-low);
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 52px;
  }
  .row + .row {
    border-top: var(--hairline);
  }
</style>
