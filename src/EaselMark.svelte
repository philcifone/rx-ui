<!--
  The Canvas heading's mark: a painter's easel. Lucide has none.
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
  aria-hidden="true"><path d="M12 2v2M5 4h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM3 17.5h18M8 17.5 5.5 22M16 17.5l2.5 4.5" /></svg>
