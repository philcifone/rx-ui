<script lang="ts">
  // A text or a shape in the picture, while its step's card is open: a drag on it
  // moves it, and its handle makes a text wider and a shape larger. Only the box is
  // drawn here: the thing itself is in the picture, or in the app's ThingLayer while
  // it moves (`onlift`). It takes only what lands on the box or its handle; the rest is the
  // stage's.
  import { onDestroy } from 'svelte';
  import type { Thing } from './layers';
  import { letters } from './letters';
  import { boxOf, hits, moved, resized, type Rect } from './paper';
  import type { Pt } from './shapes';

  interface Props {
    it: Thing;
    /** The whole photo on the stage, which its places are shares of. */
    rect: Rect;
    /** A change; `done` when the finger lifts. */
    onchange: (it: Thing, done: boolean) => void;
    /** It starts to move, and is let go. */
    onlift?: (up: boolean) => void;
    /** A tap on it, at this place on the stage: something may lie over it. */
    ontap?: (at: Pt) => void;
  }
  let { it, rect, onchange, onlift, ontap }: Props = $props();

  const linesOf = (t: Thing) => (t.kind === 'text' ? letters.near(t)?.height : undefined);
  const box = $derived(boxOf(it, rect, linesOf(it)));
  const handle = $derived<Pt>([box.x + box.w, it.kind === 'text' ? box.y + box.h / 2 : box.y + box.h]);
  let root: SVGSVGElement;
  let drag: { size: boolean; start: Pt; it: Thing; moved: boolean } | null = null;
  let guide = $state({ x: false, y: false });

  const place = (e: PointerEvent): Pt => {
    const b = root.getBoundingClientRect();
    return [e.clientX - b.left - rect.x, e.clientY - b.top - rect.y];
  };

  /** A finger went down on the stage; true if it is this one's. */
  export function down(e: PointerEvent): boolean {
    if (e.button !== 0) return false;
    const p = place(e);
    const slack = e.pointerType === 'mouse' ? 12 : 22;
    const size = Math.hypot(p[0] - handle[0], p[1] - handle[1]) < slack;
    if (!size && !hits(it, p, rect, slack, linesOf(it))) return false;
    drag = { size, start: p, it: $state.snapshot(it) as Thing, moved: false };
    return true;
  }

  export function move(e: PointerEvent): void {
    if (!drag) return;
    const p = place(e);
    const [dx, dy] = [p[0] - drag.start[0], p[1] - drag.start[1]];
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) onlift?.(true);
    drag.moved = true;
    if (drag.size) return onchange(resized(drag.it, dx, dy, rect), false);
    // The middle of the photo holds it a little.
    let next = moved(drag.it, dx, dy, rect);
    const b = boxOf(next, rect, linesOf(next));
    const [ox, oy] = [rect.w / 2 - b.x - b.w / 2, rect.h / 2 - b.y - b.h / 2];
    guide = { x: Math.abs(ox) < 7, y: Math.abs(oy) < 7 };
    if (guide.x || guide.y) next = moved(next, guide.x ? ox : 0, guide.y ? oy : 0, rect);
    onchange(next, false);
  }

  export function up(): void {
    if (drag?.moved) {
      onchange(it, true);
      onlift?.(false);
    } else if (drag && !drag.size) ontap?.([drag.start[0] + rect.x, drag.start[1] + rect.y]);
    drag = null;
    guide = { x: false, y: false };
  }

  export function leave(): void {}

  /** Not meant: a second finger came down, or the system took it. */
  export function cancel(): void {
    if (drag?.moved) {
      onchange(drag.it, false);
      onlift?.(false);
    }
    drag = null;
    guide = { x: false, y: false };
  }

  // Its card closed under the finger.
  onDestroy(() => drag?.moved && onlift?.(false));
</script>

<svg bind:this={root} aria-hidden="true">
  <g transform="translate({rect.x} {rect.y})">
    {#if guide.x}<line x1={rect.w / 2} x2={rect.w / 2} y1="0" y2={rect.h} />{/if}
    {#if guide.y}<line y1={rect.h / 2} y2={rect.h / 2} x1="0" x2={rect.w} />{/if}
    <rect class="halo" x={box.x} y={box.y} width={box.w} height={box.h} />
    <rect x={box.x} y={box.y} width={box.w} height={box.h} />
    <circle cx={handle[0]} cy={handle[1]} r="8" />
  </g>
</svg>

<style>
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    fill: none;
    pointer-events: none;
  }

  rect {
    stroke: #fff;
    stroke-width: 1.25;
    stroke-dasharray: 5 4;
  }

  .halo {
    stroke: rgb(0 0 0 / 0.6);
    stroke-width: 3;
    stroke-dasharray: none;
  }

  circle {
    fill: #fff;
    stroke: var(--accent);
    stroke-width: 2.5;
  }

  line {
    stroke: #d79921;
    stroke-width: 1.5;
  }
</style>
