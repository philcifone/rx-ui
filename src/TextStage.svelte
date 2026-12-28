<script lang="ts">
  // A text on the picture, while its card is open: a drag on it moves it, and the
  // handle at its right makes it wider. Only the box is drawn here: the letters are
  // in the picture, which the app renders again as they move.
  // It takes only what lands on the box or its handle; the rest is the stage's.
  import { letters, type Text } from './letters';
  import { boxOf, moved, resized, type Rect, type Words } from './paper';
  import type { Pt } from './shapes';

  interface Props {
    text: Text;
    /** The whole photo on the stage, which the text's places are shares of. */
    rect: Rect;
    /** A change; `done` when the finger lifts. */
    onchange: (patch: Partial<Text>, done: boolean) => void;
  }
  let { text, rect, onchange }: Props = $props();

  const words = $derived<Words>({ kind: 'text', color: '', ...text });
  const box = $derived(boxOf(words, rect, letters.of(text)?.sketch.height));
  const handle = $derived<Pt>([box.x + box.w, box.y + box.h / 2]);
  let root: SVGSVGElement;
  let drag: { size: boolean; start: Pt; it: Words; moved: boolean } | null = null;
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
    const m = slack / 3;
    if (!size && !(p[0] > box.x - m && p[0] < box.x + box.w + m && p[1] > box.y - m && p[1] < box.y + box.h + m)) return false;
    drag = { size, start: p, it: $state.snapshot(words) as Words, moved: false };
    return true;
  }

  export function move(e: PointerEvent): void {
    if (!drag) return;
    const p = place(e);
    const [dx, dy] = [p[0] - drag.start[0], p[1] - drag.start[1]];
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    if (drag.size) return onchange({ width: resized(drag.it, dx, dy, rect).width }, false);
    // The middle of the photo holds it a little.
    let next = moved(drag.it, dx, dy, rect);
    const b = boxOf(next, rect, letters.of(text)?.sketch.height);
    const [ox, oy] = [rect.w / 2 - b.x - b.w / 2, rect.h / 2 - b.y - b.h / 2];
    guide = { x: Math.abs(ox) < 7, y: Math.abs(oy) < 7 };
    if (guide.x || guide.y) next = moved(next, guide.x ? ox : 0, guide.y ? oy : 0, rect);
    onchange({ at: next.at }, false);
  }

  export function up(): void {
    if (drag?.moved) onchange({}, true);
    drag = null;
    guide = { x: false, y: false };
  }

  export function leave(): void {}

  /** Not meant: a second finger came down, or the system took it. */
  export function cancel(): void {
    if (drag?.moved) onchange({ at: drag.it.at, width: drag.it.width }, false);
    drag = null;
    guide = { x: false, y: false };
  }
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
