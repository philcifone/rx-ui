<script lang="ts">
  // A small light in a color channel's own color, on the key that picks it:
  // glowing where the channel has something set, dark where it has not. All
  // three side by side on the key for them together.
  type Color = 'red' | 'green' | 'blue';
  let { channel, lit }: { channel: 'rgb' | Color; lit: boolean } = $props();

  const lamps = $derived<Color[]>(channel === 'rgb' ? ['red', 'green', 'blue'] : [channel]);
</script>

<span class={['led', { lit }]} aria-hidden="true">
  {#each lamps as c (c)}<i style:--lamp="var(--led-{c})"></i>{/each}
</span>

<style>
  .led {
    display: flex;
    gap: 2px;
    width: 26px;
    height: 3px;
  }
  i {
    flex: 1;
    border-radius: 2px;
    background: color-mix(in srgb, var(--lamp) 38%, var(--key));
    transition:
      background 0.1s,
      box-shadow 0.1s;
  }
  .lit i {
    background: var(--lamp);
    box-shadow: 0 0 6px 1px color-mix(in srgb, var(--lamp) 80%, transparent);
  }
</style>
