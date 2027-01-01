<script lang="ts">
  import DualRange from '../../src/DualRange.svelte';
  let range = $state([20, 70]);
</script>

<div class="card">
  <DualRange lo={range[0]} hi={range[1]} labelLo="From" labelHi="To" oninput={(lo, hi) => (range = [lo, hi])} onchange={() => {}} />
  <p class="dim">{range[0]} to {range[1]}</p>
</div>

<style>
  .card {
    --under: var(--card);
    padding: 12px 14px;
    border-radius: var(--radius-lg);
    background: var(--card);
    box-shadow: var(--raised-low);
  }
  p {
    margin: 6px 0 0;
    font-size: 0.85rem;
  }
</style>
