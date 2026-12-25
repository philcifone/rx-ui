<script lang="ts">
  // A Collage step's settings, in its card: its mask (what is cut out), and
  // its copies, with how many there are.
  import Copy from '@lucide/svelte/icons/copy';
  import MaskPen from './MaskPen.svelte';

  interface Props {
    /** How many copies it has. */
    copies: number;
    /** Nothing is masked yet. */
    empty: boolean;
    disabled?: boolean;
    onmask: () => void;
    onplace: () => void;
  }
  let { copies, empty, disabled = false, onmask, onplace }: Props = $props();
  const count = $derived(`${copies} ${copies === 1 ? 'copy' : 'copies'}`);
</script>

<div class="row">
  <button class="button" {disabled} onclick={onmask} title="Edit the mask: what is copied" aria-label="Edit the mask">
    <MaskPen size={20} />
  </button>
  <button class="button" disabled={disabled || empty} onclick={onplace} title="Place the copies" aria-label="Place the copies: {count}">
    <Copy size={17} strokeWidth={1.75} />
    {copies}
  </button>
</div>

<style>
  .row {
    display: flex;
    gap: 8px;
  }
  .button {
    flex: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 40px;
    font-variant-numeric: tabular-nums;
  }
</style>
