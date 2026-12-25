<script lang="ts">
  // A slider over 0..`max` positions that knows where its default is:
  //   - a small tick under the track marks the default
  //   - dragging near it snaps onto it (lightly: within SNAP positions)
  //   - a double tap (or double click) puts it back on the default
  //   - the arrow keys move it by one value (Shift: ten) while it is in hand,
  //     clicked or tabbed to; left and right also while the mouse is over it
  // The parent maps positions to values; this only deals in positions.
  import { onMount } from 'svelte';
  import { SLIDER_STEPS, nudge, underMouse } from './slider';

  let {
    pos,
    max = SLIDER_STEPS,
    defaultPos = null,
    label,
    oninput,
    onchange,
    onreset,
    valuetext,
    onkeydown,
    at,
    middle = false,
    title,
    disabled = false,
  }: {
    /** Where the thumb is, 0..`max`. */
    pos: number;
    /** How many places it has. */
    max?: number;
    /** Where the default sits, or null if it has no place on this slider. */
    defaultPos?: number | null;
    label: string;
    /** Live position while dragging. */
    oninput: (pos: number) => void;
    /** The drag ended. */
    onchange: () => void;
    /** Double tap: back to the default. */
    onreset?: () => void;
    /** What a screen reader says for the value, if not the position. */
    valuetext?: string;
    /** Keys of the parent's own (the Raw sliders step by their unit). */
    onkeydown?: (e: KeyboardEvent) => void;
    /** The value at a position, for an arrow key to go to the next one: several
     *  positions may share a value. Without it a position is a value. */
    at?: (pos: number) => unknown;
    /** Its zero is in the middle, and it fills from there. */
    middle?: boolean;
    title?: string;
    disabled?: boolean;
  } = $props();

  /** How close counts as "on" the default: 1.2% of the track. */
  const snap = $derived(max * 0.012);
  /** Two taps this close in time (ms) and space (px) make a double tap. */
  const DOUBLE_MS = 300;
  const DOUBLE_PX = 24;

  const fraction = (p: number) => Math.min(1, Math.max(0, p / max));

  /**
   * Set by a double tap until that finger lifts: the second tap still
   * moves the thumb under it, which would undo the reset.
   */
  let resetting = false;
  /** Only a finger is drawn to the default: the arrow keys could never leave it. */
  let dragging = false;

  function input(e: Event & { currentTarget: HTMLInputElement }) {
    if (resetting) {
      e.currentTarget.value = String(pos);
      return;
    }
    let p = Number(e.currentTarget.value);
    if (dragging && defaultPos !== null && Math.abs(p - defaultPos) <= snap) {
      p = defaultPos;
      e.currentTarget.value = String(p); // the thumb sits on the tick
    }
    oninput(p);
  }

  // Our own double-tap detection: iOS does not reliably send dblclick to a
  // range input, and the first tap moves the thumb anyway, so a reset on
  // the second one is what the finger expects.
  let lastTap = { t: 0, x: 0, y: 0 };
  function pointerdown(e: PointerEvent) {
    dragging = true;
    // Safari and WebKitGTK do not focus a clicked slider, and the arrow keys
    // are the focused one's.
    if (e.pointerType === 'mouse') box.focus({ preventScroll: true });
    if (!onreset) return;
    const now = e.timeStamp;
    const near = Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) <= DOUBLE_PX;
    if (now - lastTap.t <= DOUBLE_MS && near) {
      lastTap = { t: 0, x: 0, y: 0 };
      e.preventDefault();
      resetting = true;
      onreset();
      return;
    }
    lastTap = { t: now, x: e.clientX, y: e.clientY };
  }

  // Arrow keys. The step is the value's, not the position's: a thousand
  // positions over 1 to 10 would take a hundred presses each. The change is
  // done (one undo step) when the key is let go.
  let box: HTMLInputElement;
  let stepped = false;

  function key(e: KeyboardEvent) {
    if (onkeydown) return onkeydown(e);
    const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!dir || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const p = nudge(pos, dir, e.shiftKey ? 10 : 1, max, at);
    if (p === pos) return;
    stepped = true;
    oninput(p);
  }

  function settle() {
    if (!stepped) return;
    stepped = false;
    onchange();
  }

  // Under the mouse: the keys come to the page, not to the slider.
  function enter(e: PointerEvent) {
    if (e.pointerType === 'mouse' && !disabled) underMouse.set(box, key, settle);
  }
  const leave = () => underMouse.clear(box);
  onMount(() => leave);

  // After the lifting finger's own change event, which comes first.
  const release = () => setTimeout(() => (resetting = dragging = false), 0);
</script>

<span class="wrap">
  <input
    bind:this={box}
    type="range"
    min="0"
    {max}
    {disabled}
    class={{ middle }}
    step="1"
    value={pos}
    style:--pct="{fraction(pos) * 100}%"
    style:--lo="{Math.min(fraction(pos), 0.5) * 100}%"
    style:--hi="{Math.max(fraction(pos), 0.5) * 100}%"
    oninput={input}
    onchange={(e) => {
      if (resetting) e.currentTarget.value = String(pos);
      else onchange();
    }}
    onpointerdown={pointerdown}
    onpointerup={release}
    onpointercancel={release}
    aria-label={label}
    aria-valuetext={valuetext}
    onkeydown={key}
    onkeyup={settle}
    onblur={settle}
    onpointerenter={enter}
    onpointerleave={leave}
    title={title ?? (onreset ? 'Double tap for the default' : undefined)}
  />
  {#if defaultPos !== null}
    <!-- The thumb is 22 px wide, so its centre runs from 11 px to 100% - 11 px. -->
    <span class="tick" style:left="calc(11px + (100% - 22px) * {fraction(defaultPos)})" aria-hidden="true"></span>
  {/if}
</span>

<style>
  .wrap {
    position: relative;
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
  }

  input {
    flex: 1;
    min-width: 0;
    /* No double-tap zoom on touch screens: double tap resets instead. */
    touch-action: manipulation;
  }

  /* Filled from the middle: out to one side, or in to the other. */
  .middle {
    --fill-middle: linear-gradient(to right, var(--fill-strong) var(--lo), var(--accent) var(--lo) var(--hi), var(--fill-strong) var(--hi));
  }
  .middle::-webkit-slider-runnable-track {
    background: var(--fill-middle);
  }
  .middle::-moz-range-track {
    background: var(--fill-middle);
  }
  .middle::-moz-range-progress {
    background: none;
  }

  .tick {
    position: absolute;
    top: calc(50% + 5px);
    width: 2px;
    height: 6px;
    margin-left: -1px;
    border-radius: 1px;
    background: var(--fg-dim);
    opacity: 0.7;
    pointer-events: none;
  }
</style>
