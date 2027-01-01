<script lang="ts">
  // A small light in a color channel's own color, on the key that picks it:
  // glowing where the channel has something set, dark where it has not. All
  // three side by side on the key for them together. It is all the key shows,
  // so the key needs the channel's name as its label.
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
    gap: 3px;
    width: 34px;
    height: 4px;
    margin: 0 auto; /* in the middle of any key */
  }
  i {
    flex: 1;
    border-radius: 2px;
    background: color-mix(in srgb, var(--lamp) 45%, var(--key));
    transition:
      background 0.1s,
      box-shadow 0.1s;
  }
  .lit i {
    background: var(--lamp);
    box-shadow: 0 0 6px 1px color-mix(in srgb, var(--lamp) 80%, transparent);
  }
</style>
