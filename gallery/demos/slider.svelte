<script lang="ts">
  import SliderRow from '../../src/SliderRow.svelte';
  let quality = $state(95);
  let amount = $state(40);
  let size = $state(12);
</script>

<div class="card">
  <SliderRow name="Quality" pos={quality} max={100} value={String(quality)} chars={3} oninput={(p) => (quality = Math.round(p))} />
  <SliderRow name="Amount" pos={amount} max={100} defaultPos={50} middle value={String(amount - 50)} chars={3} rest={amount === 50} help="Left darkens, right brightens. The mark is where it starts." oninput={(p) => (amount = Math.round(p))} />
  <SliderRow name="Size" pos={size} max={64} value={String(size)} chars={2} field={{ type: 'number', min: 0, max: 64, onchange: (box) => (size = Number(box.value)) }} oninput={(p) => (size = Math.round(p))} />
  <SliderRow name="Not now" pos={20} max={100} value="20" chars={3} disabled />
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
