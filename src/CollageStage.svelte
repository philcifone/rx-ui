<script lang="ts">
  // Placing a piece's copies on the photo. Covers the stage: the copy in hand
  // has a frame, whose corners size it and whose handle on a dashed line
  // turns it (double tap: level). Its keys float beside it and hide during a
  // drag. The original keeps a dashed outline; a drag out of it is another
  // copy. The numbers show during a drag.
  //
  // The stage owns the gestures and hands this component its own: one finger
  // by down, move, up and cancel; two by pair, pairMove and pairEnd. `down`
  // and `pair` say whether they took it: two fingers beside the copy zoom, and
  // one on nothing is the stage's to pan with, or to hold for the original.
  import ArrowUpToLine from '@lucide/svelte/icons/arrow-up-to-line';
  // Halves left and right of an upright line.
  import Flip from '@lucide/svelte/icons/carets-to-axis-dashed-vertical';
  import Plus from '@lucide/svelte/icons/plus';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { Cover, MAX_COPIES, addCopy, frameOf, into, middleOf, moved, pinched, removeCopy, sized, tidyCopy, transformOf, turned } from './collage';
  import type { CollageHost } from './collagehost';
  import type { CopyOf } from './lists';
  import type { Box } from './maskdraw';
  import type { Pt } from './shapes';

  interface Props {
    /** The app's store. */
    host: CollageHost;
    /** Where the whole photo sits on the stage: copies are placed in shares of it. */
    rect: Box;
    /** What is shown of it: the crop. */
    visible?: Box;
    /** The stage's size, in CSS pixels. */
    stage: { w: number; h: number };
    /** Out of sight for now: the original is being shown. */
    hidden?: boolean;
    /** The mouse cursor the stage should show. */
    cursor?: string;
  }
  let { host, rect, visible = rect, stage, hidden = false, cursor = $bindable('default') }: Props = $props();

  let root = $state<HTMLDivElement>();
  const id = $derived(host.placing);
  const center = $derived<Pt>(host.piece?.center ?? [0.5, 0.5]);
  const copies = $derived(host.piece?.copy ?? []);
  const cut = $derived(host.cutout === 'empty' ? null : host.cutout);
  const active = $derived(host.activeCopy !== null && host.activeCopy < copies.length ? host.activeCopy : null);
  const cur = $derived(active === null ? null : copies[active]);
  const plain = () => $state.snapshot(copies) as CopyOf[];

  const frame = $derived(
    cur && cut ? frameOf(cur, center, cut, rect, { x: -rect.x, y: -rect.y, w: stage.w, h: stage.h }) : null,
  );

  // What the piece covers, read from its picture made small.
  const COVER = 200;
  let cover = $state.raw<Cover | null>(null);
  $effect(() => {
    const c = cut;
    cover = null;
    if (!c) return;
    let gone = false;
    const img = new Image();
    img.onload = () => {
      if (gone) return;
      const k = Math.min(1, COVER / Math.max(img.width, img.height));
      const [w, h] = [Math.max(1, Math.round(img.width * k)), Math.max(1, Math.round(img.height * k))];
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);
      const px = ctx.getImageData(0, 0, w, h).data;
      cover = new Cover(px.filter((_, i) => i % 4 === 3), w, h, c);
    };
    img.src = c.url;
    return () => (gone = true);
  });
  const outline = $derived(cover?.outline() ?? '');

  // -- Changes ----------------------------------------------------------------

  function change(i: number, to: CopyOf, commit = true) {
    if (id) host.setCopies(id, plain().map((c, k) => (k === i ? tidyCopy(to) : c)), commit);
  }
  function flip() {
    if (cur && active !== null) change(active, { ...cur, flip: !cur.flip });
  }
  function front() {
    if (!id || active === null) return;
    const list = plain();
    list.push(...list.splice(active, 1));
    host.setCopies(id, list);
    host.activeCopy = list.length - 1;
  }

  // -- Gestures ---------------------------------------------------------------

  type What = 'move' | 'size' | 'turn';
  type Drag = { what: What | 'pull'; from: Pt; i: number; was: CopyOf[]; mid: Pt; live: boolean };
  let drag: Drag | null = null;
  let two: { was: [Pt, Pt]; i: number; list: CopyOf[]; live: boolean } | null = null;
  /** What is under way, for what shows meanwhile. */
  let busy = $state<What | 'pair' | null>(null);
  let lastTurnTap = 0;
  const DOUBLE_TAP_MS = 350;

  /** On the photo's own corner, in the stage's pixels. */
  function at(e: { clientX: number; clientY: number }): Pt {
    const b = root!.getBoundingClientRect();
    return [e.clientX - b.left - rect.x, e.clientY - b.top - rect.y];
  }
  const near = (a: Pt, b: Pt, r: number) => Math.hypot(a[0] - b[0], a[1] - b[1]) < r;
  const coarse = (e: PointerEvent) => e.pointerType !== 'mouse';

  /** Whether copy `i` is at `p`, or within `slop` of it. */
  function hits(i: number, p: Pt, slop: number): boolean {
    const c = copies[i];
    return !!c && !!cover?.covers(into(c, center, p, rect), slop / (c.scale ?? 1), rect);
  }
  /** The copy a finger at `p` means: whichever lies on top there; within
   *  reach of the one in hand, that one. */
  function under(p: Pt, slop: number): number | null {
    for (let i = copies.length - 1; i >= 0; i--) if (hits(i, p, 0)) return i;
    if (active !== null && hits(active, p, slop)) return active;
    for (let i = copies.length - 1; i >= 0; i--) if (hits(i, p, slop)) return i;
    return null;
  }
  const onOriginal = (p: Pt, slop: number) => !!cover?.covers([p[0] / rect.w, p[1] / rect.h], slop, rect);

  function handleAt(p: Pt, r: number): 'size' | 'turn' | null {
    if (!frame) return null;
    if (near(p, frame.turn, r)) return 'turn';
    return frame.corners.some((q) => near(p, q, r)) ? 'size' : null;
  }

  export function down(e: PointerEvent): boolean {
    if (!id || !cut) return false;
    const p = at(e);
    const [reach, slop] = coarse(e) ? [24, 14] : [12, 3];
    const start = (what: Drag['what'], i: number) => {
      drag = { what, from: p, i, was: plain(), mid: copies[i] ? middleOf(copies[i], center, rect) : p, live: false };
      return true;
    };
    const h = handleAt(p, reach);
    if (h && cur && active !== null) {
      if (h === 'turn') {
        const now = performance.now();
        const twice = now - lastTurnTap < DOUBLE_TAP_MS;
        lastTurnTap = twice ? 0 : now;
        if (twice) {
          change(active, { ...cur, angle: 0 });
          return true;
        }
      }
      return start(h, active);
    }
    const i = under(p, slop);
    if (i !== null) {
      host.activeCopy = i;
      return start('move', i);
    }
    return onOriginal(p, slop) && copies.length < MAX_COPIES ? start('pull', copies.length) : false;
  }

  export function move(e: PointerEvent) {
    const p = at(e);
    if (!drag) {
      const h = handleAt(p, 12);
      cursor = h === 'turn' ? 'grab' : h ? 'nwse-resize' : under(p, 3) !== null ? 'move' : onOriginal(p, 0) ? 'copy' : 'default';
      return;
    }
    if (!id) return;
    if (!drag.live) {
      if (near(p, drag.from, coarse(e) ? 5 : 2)) return;
      drag.live = true;
      if (drag.what === 'pull') {
        // Out of the original: a copy of it as it is.
        drag.was = [...drag.was, { offset: [0, 0] }];
        host.setCopies(id, drag.was, false);
        host.activeCopy = drag.i;
      }
      busy = drag.what === 'pull' ? 'move' : drag.what;
      host.holdCopy(drag.i);
    }
    const c = drag.was[drag.i];
    if (!c) return;
    const to =
      drag.what === 'size'
        ? sized(c, drag.mid, drag.from, p)
        : drag.what === 'turn'
          ? turned(c, drag.mid, drag.from, p)
          : moved(c, center, p[0] - drag.from[0], p[1] - drag.from[1], rect);
    change(drag.i, to, false);
  }

  export function up(_e: PointerEvent) {
    const d = drag;
    drag = null;
    if (d?.live) letGo();
  }

  /** The drag is over where it is: one change. */
  function letGo() {
    busy = null;
    host.holdCopy(null);
    if (id) host.setCopies(id, plain(), true);
  }

  export function cancel() {
    const d = drag;
    drag = null;
    if (!d?.live || !id) return;
    busy = null;
    const was = d.what === 'pull' ? d.was.slice(0, -1) : d.was;
    host.setCopies(id, was, false);
    if (d.what === 'pull') host.activeCopy = was.length ? was.length - 1 : null;
    host.holdCopy(null);
  }

  /** Two fingers, on the stage: taken if either is on the copy in hand. */
  export function pair(a: Pt, b: Pt): boolean {
    if (!cur || active === null) return false;
    const [p, q] = [local(a), local(b)];
    if (!hits(active, p, 30) && !hits(active, q, 30)) return false;
    two = { was: [p, q], i: active, list: plain(), live: false };
    return true;
  }
  const local = (p: Pt): Pt => [p[0] - rect.x, p[1] - rect.y];
  export function pairMove(a: Pt, b: Pt) {
    if (!two) return;
    if (!two.live) {
      two.live = true;
      busy = 'pair';
      host.holdCopy(two.i);
    }
    const c = two.list[two.i];
    if (c) change(two.i, pinched(c, center, two.was, [local(a), local(b)], rect), false);
  }
  export function pairEnd() {
    const t = two;
    two = null;
    if (t?.live) letGo();
  }

  export function leave() {
    if (!drag) cursor = 'default';
  }

  // -- What shows ---------------------------------------------------------------

  const lifted = $derived(host.held !== null ? (copies[host.held] ?? null) : null);
  const KEYS_W = 178;
  /** The keys, under the frame, or over it where there is no room; on the
   *  stage whole, and gone while the copy is out of sight (zoomed in). */
  const keysAt = $derived.by(() => {
    if (!frame) return null;
    const xs = frame.corners.map((p) => p[0] + rect.x);
    const ys = [...frame.corners, frame.turn].map((p) => p[1] + rect.y);
    const [left, right, top, foot] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    if (right < 0 || left > stage.w || foot < 0 || top > stage.h) return null;
    const y = foot + 16 + 48 < stage.h ? foot + 16 : top - 58;
    const within = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    return { x: within(frame.mid[0] + rect.x, KEYS_W / 2 + 4, stage.w - KEYS_W / 2 - 4), y: within(y, 4, stage.h - 48) };
  });
  const line = (pts: Pt[]) => pts.map((p) => `${p[0] + rect.x} ${p[1] + rect.y}`).join('L');
</script>

<div class={["collage", { hidden }]} bind:this={root}>
  <!-- The copy a finger has hold of: the picture under it is made without. -->
  {#if lifted && cut}
    <div class="window" style:left="{visible.x}px" style:top="{visible.y}px" style:width="{visible.w}px" style:height="{visible.h}px">
      <img
        src={cut.url}
        alt=""
        draggable="false"
        style:left="{rect.x - visible.x + cut.x * rect.w}px"
        style:top="{rect.y - visible.y + cut.y * rect.h}px"
        style:width="{cut.w * rect.w}px"
        style:height="{cut.h * rect.h}px"
        style:transform-origin="{(center[0] - cut.x) * rect.w}px {(center[1] - cut.y) * rect.h}px"
        style:transform={transformOf(lifted, rect)}
      />
    </div>
  {/if}

  <svg width={stage.w} height={stage.h} aria-hidden="true">
    {#if cut && outline && busy !== 'size' && busy !== 'turn'}
      <!-- The original, which another copy can be dragged out of. -->
      <svg x={rect.x + cut.x * rect.w} y={rect.y + cut.y * rect.h} width={cut.w * rect.w} height={cut.h * rect.h} viewBox="0 0 1 1" preserveAspectRatio="none" overflow="visible">
        <path d={outline} class="dark" stroke-width="3" vector-effect="non-scaling-stroke" />
        <path d={outline} class="original" vector-effect="non-scaling-stroke" />
      </svg>
    {/if}
    {#if frame}
      <path d="M{line(frame.corners)}Z" class="dark" stroke-width="3.6" />
      <path d="M{line(frame.corners)}Z" class="frame" />
      <path d="M{line([frame.from, frame.turn])}" class="dark" stroke-width="3.2" />
      <path d="M{line([frame.from, frame.turn])}" class="frame" stroke-dasharray="3 3" />
      {#each frame.corners as q, i (i)}
        <circle cx={q[0] + rect.x} cy={q[1] + rect.y} r="6" class="corner" />
      {/each}
      <circle cx={frame.turn[0] + rect.x} cy={frame.turn[1] + rect.y} r="7" class="turn" />
    {/if}
  </svg>

  {#if keysAt && cur && !busy}
    <div class="keys" role="group" aria-label="This copy" style:left="{keysAt.x}px" style:top="{keysAt.y}px">
      <button onclick={flip} aria-label="Flip" title="Flip"><Flip size={19} strokeWidth={1.75} /></button>
      <button onclick={front} disabled={active === copies.length - 1} aria-label="To front" title="To front"><ArrowUpToLine size={19} strokeWidth={1.75} /></button>
      <button onclick={() => addCopy(host)} disabled={copies.length >= MAX_COPIES} aria-label="Another copy" title="Another copy"><Plus size={19} strokeWidth={1.75} /></button>
      <button class="red" onclick={() => removeCopy(host)} aria-label="Remove this copy" title="Remove this copy"><Trash2 size={18} strokeWidth={1.75} /></button>
    </div>
  {/if}
  {#if cur && busy && busy !== 'move'}
    <p class="numbers" role="status">{Math.round((cur.scale ?? 1) * 100)}% · {Math.round(cur.angle ?? 0)}°</p>
  {/if}
</div>

<style>
  .collage {
    position: absolute;
    inset: 0;
    /* The stage takes the gestures; only the keys are this component's. */
    pointer-events: none;
  }
  .hidden {
    visibility: hidden;
  }

  .window {
    position: absolute;
    overflow: hidden;
  }
  .window img {
    position: absolute;
    max-width: none;
    will-change: transform;
    -webkit-user-select: none;
    user-select: none;
  }

  .collage > svg {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }
  path {
    fill: none;
  }
  .dark {
    stroke: rgb(0 0 0 / 0.45);
  }
  .original {
    stroke: rgb(255 255 255 / 0.85);
    stroke-width: 1.4;
    stroke-dasharray: 4 4;
  }
  /* The masks' handles' green, the same in both themes: it lies on photos. */
  .frame {
    stroke: #b8bb26;
    stroke-width: 1.6;
  }
  .corner {
    fill: #fff;
    stroke: #b8bb26;
    stroke-width: 2;
  }
  .turn {
    fill: #b8bb26;
    stroke: #fff;
    stroke-width: 2;
  }

  /* What floats on a photo is flat and dark in both themes. */
  .keys {
    position: absolute;
    translate: -50%;
    display: flex;
    padding: 0 3px;
    border-radius: 22px;
    background: rgb(29 32 33 / 0.86);
    box-shadow: 0 2px 8px rgb(0 0 0 / 0.45);
    -webkit-backdrop-filter: blur(8px);
    backdrop-filter: blur(8px);
    pointer-events: auto;
  }
  .keys button {
    display: grid;
    place-items: center;
    width: 43px;
    height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: #d3cf3f;
  }
  .keys button:active {
    opacity: 0.6;
  }
  .keys button:disabled {
    opacity: 0.35;
  }
  .keys .red {
    color: #fb6a5b;
  }

  .numbers {
    position: absolute;
    top: 10px;
    left: 50%;
    translate: -50%;
    margin: 0;
    padding: 6px 14px;
    border-radius: 16px;
    background: rgb(20 20 20 / 0.82);
    color: #eee;
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
</style>
