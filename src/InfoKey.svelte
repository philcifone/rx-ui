<script lang="ts">
  // A tiny (i) beside a setting's name: a tap shows what the setting does under
  // it, and another puts it away. The mark is small and dim so a card of
  // settings stays quiet; what can be tapped is larger than it looks.
  import Info from '@lucide/svelte/icons/info';

  interface Props {
    open: boolean;
    /** The setting's name, for a screen reader. */
    name: string;
    title?: string;
  }
  let { open = $bindable(), name, title }: Props = $props();
</script>

<button type="button" class={['info', { open }]} onclick={() => (open = !open)} aria-expanded={open} aria-label="About {name}" {title}>
  <Info size={13} strokeWidth={1.75} />
</button>

<style>
  .info {
    position: relative;
    flex: none;
    display: inline-flex;
    min-width: 0;
    min-height: 0;
    padding: 0;
    background: none;
    border: none;
    color: var(--fg-dim);
    opacity: 0.6;
  }

  .info:is(:hover, .open):not(:disabled) {
    background: none;
    opacity: 1;
  }

  .info.open {
    color: var(--accent);
  }

  .info::after {
    content: '';
    position: absolute;
    inset: -12px -9px;
  }
</style>
