<!--
  The Steps heading's mark: a flight of stairs. Lucide has none on its own.
  Takes Lucide's size and strokeWidth, so it stands among Lucide's icons.
-->
<script lang="ts">
  let { size = 20, strokeWidth = 1.75 }: { size?: number | string; strokeWidth?: number | string } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width={strokeWidth}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"><path d="M3 20h4.5v-5H12v-5h4.5V5H21" /></svg>
