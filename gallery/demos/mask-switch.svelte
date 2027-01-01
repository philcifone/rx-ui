<script lang="ts">
  import MaskToggle from '../../src/MaskToggle.svelte';
  import AddMaskKey from '../../src/AddMaskKey.svelte';
  let off = $state(false);
  let open = $state(false);
</script>

<div class="card keys">
  <MaskToggle {off} what="Mask" onclick={() => (off = !off)} />
  <AddMaskKey bind:open lit={!off} />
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
