<script lang="ts">
  // The settings of a drawn shape, on the canvas or in a Shape step: a rectangle or
  // an ellipse, its fill, and its border.
  import type { Drawing } from './paper';
  import SliderRow from './SliderRow.svelte';
  import { SLIDER_STEPS } from './slider';
  import Swatches from './Swatches.svelte';

  interface Props {
    shape: Drawing;
    /** A change; `done` false while a finger is still down. */
    onchange: (shape: Drawing, done: boolean) => void;
    disabled?: boolean;
  }
  let { shape, onchange, disabled = false }: Props = $props();

  const change = (patch: object, done = true) => onchange({ ...shape, ...patch } as Drawing, done);

  const KINDS = [
    { id: 'rect', name: 'Rectangle' },
    { id: 'ellipse', name: 'Ellipse' },
  ];

  // A shape's fill: none, a color, or one that runs into another.
  type Fill = 'none' | 'color' | 'gradient';
  const FILLS: { id: Fill; name: string }[] = [
    { id: 'none', name: 'No fill' },
    { id: 'color', name: 'Color' },
    { id: 'gradient', name: 'Gradient' },
  ];
  const fill = $derived<Fill>(!shape.fill ? 'none' : shape.fill_to ? 'gradient' : 'color');
  function setFill(to: Fill) {
    const color = to === 'none' ? undefined : (shape.fill ?? '#d79921');
    // With neither, there would be nothing to see.
    const line = to === 'none' && !shape.line ? { line: 0.004, line_color: shape.line_color ?? '#161616' } : {};
    change({ fill: color, fill_to: to === 'gradient' ? (shape.fill_to ?? '#b23a2e') : undefined, turn: to === 'gradient' ? shape.turn : undefined, ...line });
  }

  // Its border: finer steps where it is thin.
  const THICK = 0.1;
  const lineAt = (pos: number) => Math.round(THICK * (pos / SLIDER_STEPS) ** 2 * 1e5) / 1e5;
  const lineText = (v: number) => (v * 100).toFixed(1);
</script>

<div class="shape-card">
  {#if shape.shape !== 'path'}
    <div class="segmented" role="radiogroup" aria-label="Shape">
      {#each KINDS as k (k.id)}
        <button role="radio" aria-checked={shape.shape === k.id} class={{ on: shape.shape === k.id }} onclick={() => change({ shape: k.id })} {disabled}>{k.name}</button>
      {/each}
    </div>
  {/if}
  <div class="segmented" role="radiogroup" aria-label="Fill">
    {#each FILLS as f (f.id)}
      <button role="radio" aria-checked={fill === f.id} class={{ on: fill === f.id }} onclick={() => setFill(f.id)} {disabled}>{f.name}</button>
    {/each}
  </div>
  {#if shape.fill}<Swatches value={shape.fill} label="Color" onpick={(fill, done) => change({ fill }, done)} />{/if}
  {#if shape.fill_to}
    <Swatches value={shape.fill_to} label="The far color" onpick={(fill_to, done) => change({ fill_to }, done)} />
    <SliderRow
      name="Direction"
      pos={(shape.turn ?? 0) + 180}
      max={360}
      defaultPos={180}
      middle
      value="{shape.turn ?? 0}°"
      chars={5}
      rest={!shape.turn}
      {disabled}
      oninput={(p) => change({ turn: p - 180 || undefined }, false)}
      onchange={() => change({})}
      onreset={() => change({ turn: undefined })}
    />
  {/if}
  <SliderRow
    name="Border"
    pos={Math.round(Math.sqrt((shape.line ?? 0) / THICK) * SLIDER_STEPS)}
    max={SLIDER_STEPS}
    value={lineText(shape.line ?? 0)}
    chars={4}
    rest={!shape.line}
    at={(p) => lineText(lineAt(p))}
    {disabled}
    oninput={(p) => change(lineAt(p) ? { line: lineAt(p), line_color: shape.line_color ?? '#161616' } : { line: undefined, line_color: undefined }, false)}
    onchange={() => change({})}
  />
  {#if shape.line && shape.line_color}<Swatches value={shape.line_color} label="The border's color" onpick={(line_color, done) => change({ line_color }, done)} />{/if}
</div>

<style>
  .shape-card {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
</style>
