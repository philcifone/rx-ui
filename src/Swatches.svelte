<script lang="ts">
  // A color: a few to tap, and any other from the system's picker, whose key
  // shows the color in use when it is none of the few.
  import { COLORS } from './paper';

  interface Props {
    /** "#rrggbb". */
    value: string;
    /** What it colors, for a screen reader. */
    label: string;
    /** `done` once it is chosen, not while the picker is being dragged. */
    onpick: (color: string, done: boolean) => void;
  }
  let { value, label, onpick }: Props = $props();
  const own = $derived(!COLORS.includes(value));
</script>

<div class="swatches" role="radiogroup" aria-label={label}>
  {#each COLORS as c (c)}
    <button role="radio" aria-checked={c === value} aria-label={c} class={{ on: c === value }} style:background={c} onclick={() => onpick(c, true)}></button>
  {/each}
  <label class={['any', { on: own }]} style:--own={own ? value : undefined} title="Any color">
    <input type="color" {value} aria-label="Any color" oninput={(e) => onpick(e.currentTarget.value, false)} onchange={(e) => onpick(e.currentTarget.value, true)} />
  </label>
</div>

<style>
  .swatches {
    display: flex;
    justify-content: space-between;
    max-width: 340px;
    gap: 4px;
  }

  button,
  .any {
    /* Smaller where the card is narrow, and round. */
    flex: 0 1 30px;
    min-width: 0;
    height: auto;
    aspect-ratio: 1;
    min-height: 0;
    padding: 0;
    border: 0;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px rgb(128 128 128 / 0.55);
    cursor: pointer;
  }

  .on {
    box-shadow:
      0 0 0 2px var(--card),
      0 0 0 4px var(--accent);
  }

  .any {
    position: relative;
    background: var(--own, conic-gradient(#cc241d, #d79921, #98971a, #458588, #b16286, #cc241d));
  }

  .any input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }
</style>
