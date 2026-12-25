<script lang="ts">
  // A Collage on the photo; covers the stage. Moving: the copy in hand has a
  // frame, whose corners size it and whose handle on a dashed line turns it
  // (double tap: level). Each piece has a dashed outline where it was cut; once
  // its copy has left, a drag out of it is another. The numbers show
  // during a drag. Cutting: the outlines of the pieces not in hand, whose own
  // mask MaskPainter draws.
  //
  // The stage owns the gestures and hands this component its own: one finger
  // by down, move, up and cancel; two by pair, pairMove and pairEnd. `down`
  // and `pair` say whether they took it: two fingers beside the copy zoom, and
  // one on nothing is the stage's to pan with, or to hold for the original.
  import { Cover, MAX_COPIES, frameOf, into, middleOf, moved, pinched, plainPile, sized, tidyCopy, transformOf, turned } from './collage';
  import type { CollageHost, PieceShown } from './collagehost';
  import type { CopyOf, Placed } from './lists';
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
  const moving = $derived(host.collage?.mode === 'move');
  const pile = $derived(moving ? host.pile : []);
  const pieceOf = (c: Placed | null | undefined): PieceShown | undefined => host.collagePieces.find((p) => p.n === c?.piece);
  const cutOf = (p: PieceShown | undefined) => (p?.cut && p.cut !== 'empty' ? p.cut : null);
  const active = $derived(host.activeCopy !== null && host.activeCopy < pile.length ? host.activeCopy : null);
  const cur = $derived(active === null ? null : pile[active]);

  const frame = $derived.by(() => {
    const p = pieceOf(cur);
    const cut = cutOf(p);
    return cur && p && cut ? frameOf(cur, p.center, cut, rect, { x: -rect.x, y: -rect.y, w: stage.w, h: stage.h }) : null;
  });

  // What each piece covers, read from its picture made small, by its address.
  const COVER = 200;
  let covers = $state.raw<Record<string, Cover>>({});
  let gone = false;
  $effect(() => () => void (gone = true));
  const asked = new Set<string>();
  $effect(() => {
    for (const p of host.collagePieces) {
      const c = cutOf(p);
      if (!c || asked.has(c.url)) continue;
      asked.add(c.url);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, COVER / Math.max(img.width, img.height));
        const [w, h] = [Math.max(1, Math.round(img.width * k)), Math.max(1, Math.round(img.height * k))];
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (gone || !ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const px = ctx.getImageData(0, 0, w, h).data;
        covers = { ...covers, [c.url]: new Cover(px.filter((_, i) => i % 4 === 3), w, h, c) };
      };
      img.src = c.url;
    }
  });
  const coverOf = (p: PieceShown | undefined): Cover | undefined => covers[cutOf(p)?.url ?? ''];

  const inPlace = (c: CopyOf) => !c.offset[0] && !c.offset[1] && !c.flip && !c.angle && (c.scale ?? 1) === 1;
  /** The pieces outlined where they were cut: all but the one in hand, while
   *  it lies there. */
  const outlined = $derived(
    moving
      ? host.collagePieces.filter((p) => !(cur?.piece === p.n && inPlace(cur)))
      : host.collagePieces.filter((_, i) => i !== host.activePiece),
  );

  const lines = $derived(
    outlined.flatMap((p) => {
      const cut = cutOf(p);
      const d = coverOf(p)?.outline;
      return cut && d ? [{ n: p.n, cut, d }] : [];
    }),
  );

  // -- Changes ----------------------------------------------------------------

  function change(i: number, to: CopyOf, commit = true) {
    host.setPile(plainPile(host).map((c, k) => (k === i ? { ...tidyCopy(to), piece: c.piece } : c)), commit);
  }

  // -- Gestures ---------------------------------------------------------------

  type What = 'move' | 'size' | 'turn';
  type Drag = { what: What | 'pull'; from: Pt; i: number; was: Placed[]; center: Pt; mid: Pt; live: boolean };
  let drag: Drag | null = null;
  let two: { was: [Pt, Pt]; i: number; list: Placed[]; center: Pt; live: boolean } | null = null;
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
    const c = pile[i];
    const of = pieceOf(c);
    return !!c && !!of && !!coverOf(of)?.covers(into(c, of.center, p, rect), slop / (c.scale ?? 1), rect);
  }
  /** The copy a finger at `p` means: whichever lies on top there; within
   *  reach of the one in hand, that one. */
  function under(p: Pt, slop: number): number | null {
    for (let i = pile.length - 1; i >= 0; i--) if (hits(i, p, 0)) return i;
    if (active !== null && hits(active, p, slop)) return active;
    for (let i = pile.length - 1; i >= 0; i--) if (hits(i, p, slop)) return i;
    return null;
  }
  /** The piece whose place `p` is in, the last cut first, if it takes another copy. */
  const originalAt = (p: Pt, slop: number) =>
    [...outlined].reverse().find((o) => coverOf(o)?.covers([p[0] / rect.w, p[1] / rect.h], slop, rect) && pile.filter((c) => c.piece === o.n).length < MAX_COPIES);

  function handleAt(p: Pt, r: number): 'size' | 'turn' | null {
    if (!frame) return null;
    if (near(p, frame.turn, r)) return 'turn';
    return frame.corners.some((q) => near(p, q, r)) ? 'size' : null;
  }

  export function down(e: PointerEvent): boolean {
    if (!moving) return false;
    const p = at(e);
    const [reach, slop] = coarse(e) ? [24, 14] : [12, 3];
    const start = (what: Drag['what'], i: number, of: PieceShown | undefined, was = plainPile(host)) => {
      if (!of) return false;
      drag = { what, from: p, i, was, center: of.center, mid: middleOf(was[i], of.center, rect), live: false };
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
      return start(h, active, pieceOf(cur));
    }
    const i = under(p, slop);
    if (i !== null) {
      host.activeCopy = i;
      return start('move', i, pieceOf(pile[i]));
    }
    const o = originalAt(p, slop);
    // Out of the original: a copy of it as it is.
    return o ? start('pull', pile.length, o, [...plainPile(host), { offset: [0, 0], piece: o.n }]) : false;
  }

  export function move(e: PointerEvent) {
    const p = at(e);
    if (!drag) {
      const h = handleAt(p, 12);
      cursor = h === 'turn' ? 'grab' : h ? 'nwse-resize' : under(p, 3) !== null ? 'move' : originalAt(p, 0) ? 'copy' : 'default';
      return;
    }
    if (!drag.live) {
      if (near(p, drag.from, coarse(e) ? 5 : 2)) return;
      drag.live = true;
      if (drag.what === 'pull') {
        host.setPile(drag.was, false);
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
          : moved(c, drag.center, p[0] - drag.from[0], p[1] - drag.from[1], rect);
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
    if (moving) host.setPile(plainPile(host), true);
  }

  export function cancel() {
    const d = drag;
    drag = null;
    if (!d?.live || !moving) return;
    busy = null;
    const was = d.what === 'pull' ? d.was.slice(0, -1) : d.was;
    host.setPile(was, false);
    if (d.what === 'pull') host.activeCopy = was.length ? was.length - 1 : null;
    host.holdCopy(null);
  }

  /** Two fingers, on the stage: taken if either is on the copy in hand. */
  export function pair(a: Pt, b: Pt): boolean {
    const of = pieceOf(cur);
    if (!of || active === null) return false;
    const [p, q] = [local(a), local(b)];
    if (!hits(active, p, 30) && !hits(active, q, 30)) return false;
    two = { was: [p, q], i: active, list: plainPile(host), center: of.center, live: false };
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
    if (c) change(two.i, pinched(c, two.center, two.was, [local(a), local(b)], rect), false);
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

  const lifted = $derived.by(() => {
    const c = host.held === null ? undefined : pile[host.held];
    const p = pieceOf(c);
    const cut = cutOf(p);
    return c && p && cut ? { c, cut, center: p.center } : null;
  });
  const line = (pts: Pt[]) => pts.map((p) => `${p[0] + rect.x} ${p[1] + rect.y}`).join('L');
</script>

<div class={["collage", { hidden }]} bind:this={root}>
  <!-- The copy a finger has hold of: the picture under it is made without. -->
  {#if lifted}
    <div class="window" style:left="{visible.x}px" style:top="{visible.y}px" style:width="{visible.w}px" style:height="{visible.h}px">
      <img
        src={lifted.cut.url}
        alt=""
        draggable="false"
        style:left="{rect.x - visible.x + lifted.cut.x * rect.w}px"
        style:top="{rect.y - visible.y + lifted.cut.y * rect.h}px"
        style:width="{lifted.cut.w * rect.w}px"
        style:height="{lifted.cut.h * rect.h}px"
        style:transform-origin="{(lifted.center[0] - lifted.cut.x) * rect.w}px {(lifted.center[1] - lifted.cut.y) * rect.h}px"
        style:transform={transformOf(lifted.c, rect)}
      />
    </div>
  {/if}

  <svg width={stage.w} height={stage.h} aria-hidden="true">
    {#if busy !== 'size' && busy !== 'turn'}
      {#each lines as { n, cut, d } (n)}
        <!-- Where it was cut; moving, another copy can be dragged out of it. -->
        <svg x={rect.x + cut.x * rect.w} y={rect.y + cut.y * rect.h} width={cut.w * rect.w} height={cut.h * rect.h} viewBox="0 0 1 1" preserveAspectRatio="none" overflow="visible">
          <path {d} class="dark" stroke-width="3" vector-effect="non-scaling-stroke" />
          <path {d} class="original" vector-effect="non-scaling-stroke" />
        </svg>
      {/each}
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

  {#if cur && busy && busy !== 'move'}
    <p class="numbers" role="status">{Math.round((cur.scale ?? 1) * 100)}% · {Math.round(cur.angle ?? 0)}°</p>
  {/if}
</div>

<style>
  .collage {
    position: absolute;
    inset: 0;
    /* The stage takes the gestures. */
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
