<script lang="ts">
  import ConfirmKeys from '../../src/ConfirmKeys.svelte';
  import XMark from '../../src/XMark.svelte';
  import { Trash2 } from '@lucide/svelte';

  const none = () => {};
</script>

<div class="card keys">
  <ConfirmKeys title="Delete look" Icon={Trash2} choices={[{ name: 'Delete look', act: none }]} />
  <ConfirmKeys flat title="Cancel export" Icon={XMark} choices={[{ name: 'Cancel export', act: none }]} />
  <ConfirmKeys title="Remove" choices={[{ name: 'Remove step', act: none }, { name: 'And its mask', act: none }]}>
    {#snippet key(ask)}<button class="button" onclick={ask}>Remove</button>{/snippet}
  </ConfirmKeys>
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
