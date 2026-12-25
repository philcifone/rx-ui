<script lang="ts">
  // A Collage step's settings, in its card: its outline, and its copies.
  import Puzzle from '@lucide/svelte/icons/puzzle';
  import Scissors from '@lucide/svelte/icons/scissors';

  interface Props {
    /** How many copies it has. */
    copies: number;
    /** Nothing is outlined yet. */
    empty: boolean;
    disabled?: boolean;
    onoutline: () => void;
    onplace: () => void;
  }
  let { copies, empty, disabled = false, onoutline, onplace }: Props = $props();
</script>

<div class="row">
  <button class="button" {disabled} onclick={onoutline} title="Draw or change the outline">
    <Scissors size={16} strokeWidth={1.75} /> Cutout
  </button>
  <button class="button" disabled={disabled || empty} onclick={onplace} title="Place the copies">
    <Puzzle size={16} strokeWidth={1.75} />
    {copies}
    {copies === 1 ? 'copy' : 'copies'}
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
  }
</style>
