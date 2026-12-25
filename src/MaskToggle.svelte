<script lang="ts">
  // The venetian mask as a switch (D-75), a hardware key whose icon is its
  // light (.raised.glow): lit while the mask is used, dim while it is off. The
  // same control in two places: a step's or a group's header (its whole mask)
  // and each part of the mask (that part).
  // The key is low, to sit in a row; the label around it is the touch target.
  import VenetianMask from '@lucide/svelte/icons/venetian-mask';

  let {
    off,
    what,
    onclick,
    disabled = false,
  }: { off: boolean; what: string; onclick: () => void; disabled?: boolean } = $props();
</script>

<label class="mask-toggle" title={off ? `${what[0].toUpperCase()}${what.slice(1)} is off: tap to use it again` : `Switch ${what} off (it is kept)`}>
  <button class={['raised glow', { lit: !off }]} {onclick} {disabled} aria-pressed={!off} aria-label="Use {what}">
    <VenetianMask size={17} strokeWidth={1.75} />
  </button>
</label>

<style>
  .mask-toggle {
    flex: none;
    display: inline-flex;
    align-items: center;
    min-height: 38px;
    padding: 0 3px;
  }

  /* As tall as the on/off key in the same header. */
  button {
    display: grid;
    place-items: center;
    width: 38px;
    height: 26px;
    min-width: 0;
    min-height: 0;
    padding: 0;
  }
</style>
