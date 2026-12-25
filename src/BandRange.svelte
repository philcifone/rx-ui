<script lang="ts">
  // A span on a band of colors: hues, which go round, or dark to light, which
  // do not. An end drags to widen it from the other end; its middle moves it.
  // The value is its middle and half its length, in shares of the band.
  interface Props {
    /** Middle and half. */
    span: [number, number];
    /** The band's colors, as CSS gradient stops. */
    stops: string;
    /** It goes round: past one end is the other. */
    round?: boolean;
    label: string;
    disabled?: boolean;
    /** While dragged, then once when let go. */
    oninput: (span: [number, number]) => void;
    onchange: () => void;
  }
  let { span, stops, round = false, label, disabled = false, oninput, onchange }: Props = $props();

  const LEAST = 0.01;
  const MOST = $derived(round ? 0.98 : 1);
  const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const wrap = (v: number) => ((v % 1) + 1) % 1;
  const tidy = (v: number) => Math.round(v * 10000) / 10000;
  const on = (v: number) => (round ? wrap(v) : clamp(v));

  const lo = $derived(on(span[0] - span[1]));
  const hi = $derived(on(span[0] + span[1]));
  /** The stretch taken, in two when it goes round the end. */
  const taken = $derived(lo <= hi ? [[lo, hi]] : [[lo, 1], [0, hi]]);

  /** From `b` to `a`, the short way when it goes round. */
  const far = (a: number, b: number) => (round ? a - b - Math.round(a - b) : a - b);

  let grab: { from: number } | { side: 1 | -1; other: number } | null = null;
  const at = (e: PointerEvent) => {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return clamp((e.clientX - b.left) / b.width);
  };

  function down(e: PointerEvent) {
    if (disabled || e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const d = far(at(e), span[0]);
    const side = d < 0 ? -1 : 1;
    grab = Math.abs(d) < span[1] * 0.5 ? { from: d } : { side, other: span[0] - side * span[1] };
  }

  function move(e: PointerEvent) {
    if (!grab) return;
    if ('from' in grab) return send(at(e) - grab.from, span[1]);
    // From the other end to the finger, the way this end goes.
    const t = far(at(e), grab.other) * grab.side;
    const half = clamp(round && t < 0 ? t + 1 : t, LEAST, MOST) / 2;
    send(grab.other + grab.side * half, half);
  }

  function send(mid: number, half: number) {
    oninput([tidy(on(mid)), tidy(half)]);
  }

  function up() {
    if (grab) onchange();
    grab = null;
  }

  function key(e: KeyboardEvent, side: 1 | -1) {
    const step = { ArrowLeft: -0.01, ArrowDown: -0.01, ArrowRight: 0.01, ArrowUp: 0.01 }[e.key];
    if (!step || disabled) return;
    e.preventDefault();
    const other = span[0] - side * span[1];
    const half = clamp(2 * span[1] + side * step, LEAST, MOST) / 2;
    send(other + side * half, half);
    onchange();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (its two ends are sliders, for the keyboard) -->
<div
  class={['band', { disabled }]}
  style:--band="linear-gradient(to right, {stops})"
  onpointerdown={down}
  onpointermove={move}
  onpointerup={up}
  onpointercancel={up}
>
  <div class="track"></div>
  {#if !disabled}
    {#each taken as [a, b], i (i)}
      <div class="taken" style:clip-path="inset(-2px {(1 - b) * 100}% -2px {a * 100}%)"></div>
    {/each}
    {#each [{ side: -1 as const, v: lo, name: 'start' }, { side: 1 as const, v: hi, name: 'end' }] as { side, v, name } (name)}
      <div
        class="end"
        style:left="{v * 100}%"
        role="slider"
        tabindex="0"
        aria-label="{label}, {name}"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={Math.round(v * 100)}
        onkeydown={(e) => key(e, side)}
      ></div>
    {/each}
  {/if}
</div>

<style>
  .band {
    position: relative;
    flex: 1;
    min-width: 0;
    height: 34px;
    /* Room for an end at either end. */
    margin: 0 5px;
    cursor: grab;
    touch-action: pan-y;
  }

  .disabled {
    opacity: 0.35;
    cursor: default;
  }

  .track {
    position: absolute;
    inset: 9px 0;
    border-radius: 6px;
    background: var(--band);
    opacity: 0.45;
  }

  /* The whole band again at full strength, cut to the stretch. */
  .taken {
    position: absolute;
    inset: 9px 0;
    background: var(--band);
    box-shadow:
      0 -2px 0 var(--fg),
      0 2px 0 var(--fg);
  }

  .end {
    position: absolute;
    top: 4px;
    bottom: 4px;
    width: 10px;
    margin-left: -5px;
    border-radius: 5px;
    background: #fff;
    box-shadow:
      0 0 0 0.5px rgb(0 0 0 / 0.15),
      0 1px 4px rgb(0 0 0 / 0.4);
  }
</style>
