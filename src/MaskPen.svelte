<script lang="ts">
  // The venetian mask with a pencil over its corner: change a mask. Both are
  // Lucide's (venetian-mask, and the pencil of user-pen; ISC license); the
  // pencil stands in a gap cut out of the mask, as in Slashed.
  import { OFF_PATHS } from './offpaths';

  let { size = 20, strokeWidth = 1.75 }: { size?: number; strokeWidth?: number } = $props();

  // Mask ids are page-wide, so each icon needs its own.
  const id = $props.id();
  const PEN =
    'M21.378 16.626a1 1 0 0 0-3.004-3.004l-4.01 4.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z';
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
  aria-hidden="true"
>
  <defs>
    <mask id="pen-{id}" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
      <rect width="24" height="24" fill="white" stroke="none" />
      <path d={PEN} fill="black" stroke="black" stroke-width={strokeWidth + 3.5} />
    </mask>
  </defs>
  <g mask="url(#pen-{id})">
    <!-- A little up, so the pencil has the corner. -->
    <g transform="translate(0 -3)">
      {#each OFF_PATHS.venetianMask as d (d)}<path {d} />{/each}
    </g>
  </g>
  <path d={PEN} />
</svg>
