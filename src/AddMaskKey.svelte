<script lang="ts">
  // Add mask: a plus and the mask, on a hardware key. The icons are its light
  // (.raised.glow): lit while the step has a mask in use. The plus turns to
  // close the choices it opened.
  import Plus from '@lucide/svelte/icons/plus';
  import VenetianMask from '@lucide/svelte/icons/venetian-mask';
  import { tip } from './hold';

  interface Props {
    open: boolean;
    /** A mask here is in use. */
    lit?: boolean;
    disabled?: boolean;
    title?: string;
  }
  let { open = $bindable(), lit = false, disabled = false, title = 'Add mask' }: Props = $props();
</script>

<button class={['raised glow opens add-mask', { lit, open }]} onclick={() => (open = !open)} {disabled} aria-expanded={open} {title} aria-label="Add mask" {@attach tip}>
  <Plus size={14} strokeWidth={2} />
  <VenetianMask size={19} strokeWidth={1.75} />
</button>

<style>
  .add-mask {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-width: 58px;
    min-height: 34px;
    padding: 0 10px 0 8px;
  }

  .add-mask > :global(svg:first-child) {
    transition: rotate 0.15s;
  }

  .open > :global(svg:first-child) {
    rotate: 45deg;
  }
</style>
