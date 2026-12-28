<script lang="ts">
  // The canvas on the crop screen's stage: the paper with the picture on it, its
  // items, and what the fingers do to them.
  //
  // Setting the size (`sizing`): a side or a corner of the frame pulls the paper's
  // edge, a drag anywhere else moves the picture on it, and a pinch makes the
  // picture larger or smaller; the paper keeps its inches, so the dpi gives.
  // Otherwise the frame has no handles and cannot be moved: a tap picks an item, a
  // drag moves it, its handle makes it wider or larger, and a pinch looks closer
  // (tapped twice, all of it shows again). With a shape armed, a drag draws it.
  import type { Snippet } from 'svelte';
  import { letters } from './letters';
  import { boxOf, drawnShape, evened, hits, inchText, inchesOf, moved, paperRect, placed, printDpi, pulled, resized, shaped, type Drawing, type Paper, type Rect, type Side, type Size, type Words } from './paper';
  import PaperLayer from './PaperLayer.svelte';
  import type { Pt } from './shapes';

  interface Props {
    paper: Paper;
    /** The picture in its own pixels, as it is without the paper. */
    photo: Size;
    /** The picture, to fill the box it is given. */
    children: Snippet<[Rect]>;
    onpaper: (p: Paper) => void;
    sizing: boolean;
    /** The ratio the frame keeps while it is pulled. */
    ratio: 'even' | [number, number] | null;
    /** The item in hand, by its place in the paper's list. */
    open: number | null;
    /** The shape to be drawn next. */
    arm: 'rect' | 'ellipse' | 'loop' | null;
    /** The picture is lifted off, to see what is under it. */
    lifted: boolean;
    unit: 'in' | 'cm';
  }
  let { paper, photo, children, onpaper, sizing, ratio, open = $bindable(), arm = $bindable(), lifted, unit }: Props = $props();

  let sw = $state(0);
  let sh = $state(0);
  let root: HTMLDivElement;
  const PAD = $derived(sizing ? 34 : 20);

  /** Looking closer: how much, and the paper's middle on the stage, from the
   *  stage's own. */
  let view = $state({ z: 1, x: 0, y: 0 });
  $effect(() => {
    if (sizing) view = { z: 1, x: 0, y: 0 };
  });
  /** The picture's box on the stage, the whole paper fitting it at `z` 1. */
  const at = $derived.by<Rect>(() => {
    const r = paperRect(paper.border, { x: 0, y: 0, ...photo });
    const s = Math.max(1e-6, Math.min((sw - 2 * PAD) / r.w, (sh - 2 * PAD) / r.h)) * view.z;
    return { x: sw / 2 + view.x - (r.x + r.w / 2) * s, y: sh / 2 + view.y - (r.y + r.h / 2) * s, w: photo.w * s, h: photo.h * s };
  });
  const frame = $derived(paperRect(paper.border, at));
  const items = $derived(paper.item ?? []);
  type Any = Drawing | Words;
  const inHand = $derived(open === null || sizing ? null : (items[open] ?? null));
  const linesOf = (it: Any) => (it.kind === 'text' ? letters.of(it)?.sketch.height : undefined);
  const boxed = $derived(inHand && inHand.kind !== 'photo' && !inHand.off ? boxOf(inHand, at, linesOf(inHand)) : null);
  /** Where the item's handle is, on the picture. */
  const handle = (b: Rect, it: Any): Pt => [b.x + b.w, it.kind === 'text' ? b.y + b.h / 2 : b.y + b.h];

  let guide = $state({ x: false, y: false });
  /** What a drag is doing, in words. */
  let say = $state('');
  const tellSize = (p: Paper) => {
    const s = inchesOf(p, photo);
    say = `${inchText(s.w, unit)} x ${inchText(s.h, unit)} ${unit}, ${Math.round(printDpi(p, photo))} dpi`;
  };
  const label = $derived(say || (arm ? (arm === 'loop' ? 'Draw round it' : 'Drag to draw it') : ''));

  function setItem(i: number, it: Any) {
    onpaper({ ...paper, item: items.map((was, k) => (k === i ? it : was)) });
  }

  // ---------------------------------------------------------------------
  // Fingers

  const down = new Map<number, Pt>();
  type Was = { paper: Paper; at: Rect; start: Pt; moved: boolean };
  let drag:
    | (Was & ({ kind: 'side'; sides: Side[] } | { kind: 'slide' } | { kind: 'pan'; view: typeof view } | { kind: 'draw'; line: Pt[] } | { kind: 'item' | 'size'; index: number; it: Any }))
    | null = null;
  let pinch: { paper: Paper; frame: Rect; view: typeof view; apart: number; mid: Pt } | null = null;
  let line = $state.raw<Pt[]>([]);
  let tapped = 0;

  const place = (e: PointerEvent | WheelEvent): Pt => {
    const b = root.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };
  const apart = () => {
    const [a, b] = [...down.values()];
    return { apart: Math.max(8, Math.hypot(a[0] - b[0], a[1] - b[1])), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Pt };
  };
  /** From the picture's corner. */
  const onPhoto = (p: Pt, on = at): Pt => [p[0] - on.x, p[1] - on.y];

  /** A second finger: what the first began was not meant. */
  function undo() {
    if (drag?.moved) onpaper(drag.paper);
    drag = null;
    line = [];
    guide = { x: false, y: false };
  }

  function pressed(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.isPrimary) {
      // Any finger still listed lost its lift on the way.
      down.clear();
      drag = pinch = null;
    }
    root.setPointerCapture(e.pointerId);
    const p = place(e);
    down.set(e.pointerId, p);
    if (down.size === 2) {
      undo();
      pinch = { paper: $state.snapshot(paper) as Paper, frame, view: { ...view }, ...apart() };
      return;
    }
    if (down.size > 2) return;
    const slack = e.pointerType === 'mouse' ? 12 : 22;
    const was: Was = { paper: $state.snapshot(paper) as Paper, at, start: p, moved: false };
    if (sizing) {
      const sides = sidesAt(p, slack);
      drag = sides.length ? { ...was, kind: 'side', sides } : { ...was, kind: 'slide' };
      return;
    }
    const q = onPhoto(p);
    if (arm) {
      drag = { ...was, kind: 'draw', line: [q] };
      return;
    }
    if (inHand && inHand.kind !== 'photo' && boxed && open !== null) {
      const h = handle(boxed, inHand);
      if (Math.hypot(q[0] - h[0], q[1] - h[1]) < slack) {
        drag = { ...was, kind: 'size', index: open, it: $state.snapshot(inHand) as Any };
        return;
      }
    }
    const under = (it: (typeof items)[number], slackOf: number) => it.kind !== 'photo' && !it.off && hits(it, q, at, slackOf, linesOf(it));
    // The one in hand first, then from the top down.
    const found = open !== null && inHand && under(inHand, slack) ? open : items.reduce((top, it, i) => (under(it, slack) ? i : top), -1);
    const twice = e.timeStamp - tapped < 320;
    tapped = e.timeStamp;
    if (found >= 0) {
      open = found;
      drag = { ...was, kind: 'item', index: found, it: $state.snapshot(items[found]) as Any };
    } else {
      if (twice) view = { z: 1, x: 0, y: 0 };
      open = null;
      if (view.z > 1) drag = { ...was, kind: 'pan', view: { ...view } };
    }
  }

  function sidesAt(p: Pt, slack: number): Side[] {
    const [dl, dr, dt, db] = [frame.x, frame.x + frame.w, frame.y, frame.y + frame.h].map((v, i) => Math.abs(p[i < 2 ? 0 : 1] - v));
    const across = p[0] > frame.x - slack && p[0] < frame.x + frame.w + slack;
    const along = p[1] > frame.y - slack && p[1] < frame.y + frame.h + slack;
    const out: Side[] = [];
    if (along && Math.min(dl, dr) < slack) out.push(dl < dr ? 'l' : 'r');
    if (across && Math.min(dt, db) < slack) out.push(dt < db ? 't' : 'b');
    return out;
  }

  function dragged(e: PointerEvent) {
    e.stopPropagation();
    const p = place(e);
    if (!down.has(e.pointerId)) {
      if (e.pointerType === 'mouse') hover = cursorAt(p);
      return;
    }
    down.set(e.pointerId, p);
    if (pinch) {
      if (down.size < 2) return;
      const now = apart();
      const k = now.apart / pinch.apart;
      const [mx, my] = [now.mid[0] - pinch.mid[0], now.mid[1] - pinch.mid[1]];
      if (sizing) {
        const { paper: next, mid } = placed(pinch.paper, photo, k, mx / pinch.frame.w, my / pinch.frame.h);
        guide = mid;
        tellSize(next);
        return onpaper(next);
      }
      return look(pinch.view, k, pinch.mid, [mx, my]);
    }
    if (!drag) return;
    const [dx, dy] = [p[0] - drag.start[0], p[1] - drag.start[1]];
    // A few pixels of wobble is still a tap.
    if (!drag.moved && drag.kind !== 'draw' && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    const long = Math.max(drag.at.w, drag.at.h);
    if (drag.kind === 'side') {
      let next = pulled(drag.paper, photo, drag.sides, dx / long, dy / long, 8 / long);
      if (ratio) {
        // All sides follow the one that was pulled furthest.
        const out = { l: -dx, r: dx, t: -dy, b: dy };
        const m = Math.max(0, Math.min(...drag.paper.border) + Math.max(...drag.sides.map((s) => out[s])) / long);
        next = shaped(evened(drag.paper, photo, m), photo, ratio);
      }
      tellSize(next);
      onpaper(next);
    } else if (drag.kind === 'slide') {
      const r = paperRect(drag.paper.border, drag.at);
      const { paper: next, mid } = placed(drag.paper, photo, 1, dx / r.w, dy / r.h);
      guide = mid;
      onpaper(next);
    } else if (drag.kind === 'pan') {
      look(drag.view, 1, drag.start, [dx, dy]);
    } else if (drag.kind === 'draw') {
      for (const ev of e.getCoalescedEvents?.() ?? [e]) drag.line.push(onPhoto(place(ev), drag.at));
      line = arm === 'loop' ? [...drag.line] : [drag.line[0], drag.line.at(-1)!];
    } else if (drag.kind === 'size') {
      setItem(drag.index, resized(drag.it, dx, dy, drag.at));
    } else {
      // The middle of the paper holds it a little.
      let next = moved(drag.it, dx, dy, drag.at);
      const b = boxOf(next, at, linesOf(next));
      const [ox, oy] = [frame.x + frame.w / 2 - at.x - b.x - b.w / 2, frame.y + frame.h / 2 - at.y - b.y - b.h / 2];
      guide = { x: Math.abs(ox) < 7, y: Math.abs(oy) < 7 };
      if (guide.x || guide.y) next = moved(next, guide.x ? ox : 0, guide.y ? oy : 0, at);
      setItem(drag.index, next);
    }
  }

  function lifted_(e: PointerEvent) {
    e.stopPropagation();
    down.delete(e.pointerId);
    if (pinch) {
      if (!down.size) pinch = null;
    } else if (drag) {
      const d = drag;
      drag = null;
      if (e.type === 'pointercancel') {
        if (d.moved) onpaper(d.paper);
      } else if (d.kind === 'draw') {
        const kind = arm;
        const far = Math.max(...d.line.map((q) => Math.hypot(q[0] - d.line[0][0], q[1] - d.line[0][1])));
        const it = kind && far > 8 ? drawnShape(kind, d.line, d.at) : null;
        if (it) {
          const top = items.length;
          onpaper({ ...paper, item: [...items, it] });
          open = top;
          arm = null;
        }
      }
    }
    if (down.size) return;
    line = [];
    say = '';
    guide = { x: false, y: false };
  }

  /** Look closer by `k` about `p`, and move by `by`; no further out than all of it. */
  function look(was: typeof view, k: number, p: Pt, by: Pt = [0, 0]) {
    const z = Math.min(8, Math.max(1, was.z * k));
    if (z <= 1.001) return void (view = { z: 1, x: 0, y: 0 });
    const q = z / was.z;
    const to = (v: number, from: number, size: number, move: number, most: number) => {
      const next = from - size / 2 + move - (from - size / 2 - v) * q;
      return Math.min(most, Math.max(-most, next));
    };
    view = { z, x: to(was.x, p[0], sw, by[0], sw * z * 0.5), y: to(was.y, p[1], sh, by[1], sh * z * 0.5) };
  }

  const wheel = (el: HTMLElement) => {
    const on = (e: WheelEvent) => {
      e.preventDefault();
      // A trackpad's pinch comes as a wheel with Ctrl.
      const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      if (sizing) onpaper(placed($state.snapshot(paper) as Paper, photo, k, 0, 0).paper);
      else look(view, k, place(e));
    };
    el.addEventListener('wheel', on, { passive: false });
    return () => el.removeEventListener('wheel', on);
  };

  // The mouse's cursor for what it is over.
  let hover = $state('default');
  function cursorAt(p: Pt): string {
    if (sizing) {
      const s = sidesAt(p, 12).join('');
      if (!s) return 'grab';
      return s.length === 1 ? ('lr'.includes(s) ? 'ew-resize' : 'ns-resize') : s === 'lt' || s === 'rb' ? 'nwse-resize' : 'nesw-resize';
    }
    if (arm) return 'crosshair';
    const q = onPhoto(p);
    if (inHand && inHand.kind !== 'photo' && boxed) {
      const h = handle(boxed, inHand);
      if (Math.hypot(q[0] - h[0], q[1] - h[1]) < 12) return inHand.kind === 'text' ? 'ew-resize' : 'nwse-resize';
    }
    return items.some((it) => it.kind !== 'photo' && !it.off && hits(it, q, at, 12, linesOf(it))) ? 'move' : 'default';
  }

  const drawing = $derived(line.length > 1 ? { x: Math.min(line[0][0], line.at(-1)![0]), y: Math.min(line[0][1], line.at(-1)![1]), w: Math.abs(line[0][0] - line.at(-1)![0]), h: Math.abs(line[0][1] - line.at(-1)![1]) } : null);
</script>

<div
  class="canvas-stage"
  bind:this={root}
  bind:clientWidth={sw}
  bind:clientHeight={sh}
  style:cursor={hover}
  onpointerdown={pressed}
  onpointermove={dragged}
  onpointerup={lifted_}
  onpointercancel={lifted_}
  role="presentation"
  {@attach wheel}
>
  {#if sw && sh}
    <PaperLayer {paper} photo={at} stage={{ w: sw, h: sh }} side="under" />
    <div class={['picture', { lifted }]} style:left="{at.x}px" style:top="{at.y}px" style:width="{at.w}px" style:height="{at.h}px">{@render children(at)}</div>
    <PaperLayer {paper} photo={at} stage={{ w: sw, h: sh }} side="over" />
    <svg aria-hidden="true">
      {#if guide.x}<line class="guide" x1={frame.x + frame.w / 2} x2={frame.x + frame.w / 2} y1={frame.y} y2={frame.y + frame.h} />{/if}
      {#if guide.y}<line class="guide" y1={frame.y + frame.h / 2} y2={frame.y + frame.h / 2} x1={frame.x} x2={frame.x + frame.w} />{/if}
      {#if sizing}
        {const [l, t, r, b] = $derived([frame.x, frame.y, frame.x + frame.w, frame.y + frame.h])}
        {const [mx, my] = $derived([(l + r) / 2, (t + b) / 2])}
        {const marks = $derived(`M${l} ${t + 18}V${t}H${l + 18} M${r - 18} ${t}H${r}V${t + 18} M${l} ${b - 18}V${b}H${l + 18} M${r - 18} ${b}H${r}V${b - 18} M${mx - 12} ${t}h24 M${mx - 12} ${b}h24 M${l} ${my - 12}v24 M${r} ${my - 12}v24`)}
        <rect class="edge" x={l} y={t} width={frame.w} height={frame.h} />
        <path class="halo" d={marks} />
        <path class="marks" d={marks} />
      {/if}
      {#if boxed && inHand && inHand.kind !== 'photo'}
        {const h = $derived(handle(boxed, inHand))}
        <rect class="halo thin" x={at.x + boxed.x} y={at.y + boxed.y} width={boxed.w} height={boxed.h} />
        <rect class="box" x={at.x + boxed.x} y={at.y + boxed.y} width={boxed.w} height={boxed.h} />
        <circle cx={at.x + h[0]} cy={at.y + h[1]} r="8" />
      {/if}
      {#if drawing}
        {#if arm === 'loop'}
          <polyline class="drawn" points={line.map((p) => `${at.x + p[0]},${at.y + p[1]}`).join(' ')} />
        {:else if arm === 'ellipse'}
          <ellipse class="drawn" cx={at.x + drawing.x + drawing.w / 2} cy={at.y + drawing.y + drawing.h / 2} rx={drawing.w / 2} ry={drawing.h / 2} />
        {:else}
          <rect class="drawn" x={at.x + drawing.x} y={at.y + drawing.y} width={drawing.w} height={drawing.h} />
        {/if}
      {/if}
    </svg>
    {#if label}<div class="say" role="status">{label}</div>{/if}
  {/if}
</div>

<style>
  .canvas-stage {
    position: absolute;
    inset: 0;
    overflow: hidden;
    touch-action: none;
  }

  .picture {
    position: absolute;
    overflow: hidden;
    pointer-events: none;
  }

  .lifted {
    visibility: hidden;
  }

  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    fill: none;
    pointer-events: none;
  }

  .edge {
    stroke: rgb(255 255 255 / 0.9);
    stroke-width: 1;
  }

  .halo {
    stroke: rgb(0 0 0 / 0.45);
    stroke-width: 6;
  }

  .halo.thin {
    stroke: rgb(0 0 0 / 0.6);
    stroke-width: 3;
  }

  .marks {
    stroke: #fff;
    stroke-width: 4;
  }

  .box {
    stroke: #fff;
    stroke-width: 1.25;
    stroke-dasharray: 5 4;
  }

  circle {
    fill: #fff;
    stroke: var(--accent);
    stroke-width: 2.5;
  }

  .guide {
    stroke: #d79921;
    stroke-width: 1.5;
  }

  .drawn {
    stroke: var(--accent);
    stroke-width: 2;
  }

  .say {
    position: absolute;
    left: 50%;
    bottom: 10px;
    transform: translateX(-50%);
    padding: 4px 13px;
    border-radius: 99px;
    background: rgb(20 20 20 / 0.78);
    color: #eee;
    font-size: 0.8rem;
    white-space: nowrap;
    pointer-events: none;
  }
</style>
