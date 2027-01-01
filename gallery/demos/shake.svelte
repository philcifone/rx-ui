<script lang="ts">
  import ShakeRow from '../../src/ShakeRow.svelte';
  import SliderRow from '../../src/SliderRow.svelte';
  let values = $state([30, 70]);
</script>

<div class="card">
  <ShakeRow title="Random settings" onclick={() => (values = values.map(() => Math.round(Math.random() * 100)))} />
  {#each ['Amount', 'Angle'] as name, i (name)}
    <SliderRow {name} pos={values[i]} max={100} value={String(values[i])} chars={3} oninput={(p) => (values[i] = Math.round(p))} />
  {/each}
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
