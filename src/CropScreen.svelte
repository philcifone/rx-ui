<script lang="ts">
  // The crop screen, as in Photos: the whole photo with a frame over it, and
  // three modes. Crop: drag a corner to size the frame, the middle to move it
  // and, free of a ratio, an edge to move that side; turn the photo a quarter,
  // or straighten it. Perspective: sliders that tilt the photo under the frame,
  // showing around it, dimmed, what is cut away. Canvas (where the app has one):
  // a border round what is left, its print size, and shapes and text on it
  // (CanvasStage, CanvasSize, CanvasTray). Enter is Crop and Escape is Cancel.
  //
  // The frame is worked out in the photo's own whole pixels, so a ratio
  // holds to the pixel whatever the screen size, and is stored as shares of
  // the photo.
  //
  // The tilt is drawn by the page: the picture as it is without one, through
  // the matrix the engine would use (tilt.ts), so a slider waits for nothing.
  //
  // Photo | Result (glitchRx): the crop and the tilts before the steps, or of
  // the finished picture. An app without the choice leaves it out of its host.
  import Magnifier from './Magnifier.svelte';
  import FlipHorizontal from '@lucide/svelte/icons/rectangle-horizontal';
  import FlipVertical from '@lucide/svelte/icons/rectangle-vertical';
  import PenLine from '@lucide/svelte/icons/pen-line';
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
  import RotateCw from '@lucide/svelte/icons/rotate-cw';
  import { untrack } from 'svelte';
  import { CROP_RATIOS, cropRect, ratioLabel, ratioSize, ratioValue } from './crop';
  import type { CropHost } from './crophost';
  import SliderRow from './SliderRow.svelte';
  import { MAX_LINES, invert, isLevel, mapLine, matrix3d, mul, scaled, spinMatrix, tiltMatrix, type Line, type Mat, type Tilt } from './tilt';
  import CanvasSize from './CanvasSize.svelte';
  import CanvasStage from './CanvasStage.svelte';
  import CanvasTray from './CanvasTray.svelte';
  import ConfirmKeys from './ConfirmKeys.svelte';
  import { idOf, stepKey, viewOf, type Layers } from './layers';
  import { noPaper, type Paper } from './paper';
  import XMark from './XMark.svelte';

  let { host }: { host: CropHost } = $props();

  type Mode = 'crop' | 'perspective' | 'canvas';
  /** The modes, and what each does to the photo or the result. */
  const MODES = $derived<{ id: Mode; label: string; verb: string }[]>([
    { id: 'crop', label: 'Crop', verb: 'Crop the' },
    { id: 'perspective', label: 'Perspective', verb: 'Tilt the' },
    ...(host.setCropPaper ? [{ id: 'canvas' as const, label: 'Canvas', verb: '' }] : []),
  ]);
  /** What it was opened for: something on the canvas, by its key. */
  const first = untrack(() => host.cropping?.open ?? null);
  let mode = $state<Mode>(first === null ? 'crop' : 'canvas');

  // Before the app knows the photo's size no frame is drawn, rather than a
  // square one.
  const W = $derived(host.cropSize?.w ?? 1);
  const H = $derived(host.cropSize?.h ?? 1);

  // The area the photo is fitted into, measured. In
  // Perspective there is room around it, for what the tilt cuts away: the
  // frame stays put as a slider moves, where fitting the moved photo's
  // outline would zoom under the finger.
  let aw = $state(0);
  let ah = $state(0);
  const PAD = 22;
  const MARGIN = 0.14;
  const room = $derived(mode === 'perspective' ? 1 + 2 * MARGIN : 1);
  const scale = $derived(Math.max(1e-6, Math.min((aw - 2 * PAD) / (W * room), (ah - 2 * PAD) / (H * room))));
  const img = $derived({ x: (aw - W * scale) / 2, y: (ah - H * scale) / 2, w: W * scale, h: H * scale });

  /** The frame in photo pixels. */
  const r = $derived.by(() => {
    const c = host.cropping?.rect ?? { x: 0, y: 0, w: 1, h: 1 };
    return { x: c.x * W, y: c.y * H, w: c.w * W, h: c.h * H };
  });
  const px = $derived(cropRect(host.cropping?.rect, W, H));

  /** From the level photo's pixels to where the tilt moves them. */
  const tilt = $derived(tiltMatrix(host.cropTilt, W, H));
  /** The box and transform of a picture `spin` turns behind: turned, then
   *  tilted if `by` says so. */
  function placed(spin: number, by: Mat | null) {
    const size = spin % 2 ? { w: H, h: W } : { w: W, h: H };
    const turn = spinMatrix(spin, size);
    const transform = spin % 4 || by ? matrix3d(scaled(by ? mul(by, turn) : turn, scale)) : undefined;
    return { w: size.w * scale, h: size.h * scale, transform };
  }
  const drawn = $derived.by(() => {
    const p = host.cropPicture;
    return p && { url: p.url, ...placed(p.spin, isLevel(host.cropTilt) ? null : tilt) };
  });

  // Ratio: width / height in pixels, or null when free. `choice` is the
  // menu entry; `portrait` turns the others (except Original, which is
  // the photo's own shape).
  let choice = $state('free');
  let portrait = $state(false);
  const sides = $derived(CROP_RATIOS.find((c) => c.id === choice)?.sides ?? null);
  const ratio = $derived(ratioValue(sides, portrait, W / H));
  const turnable = $derived(!!sides && sides[0] !== 0 && sides[0] !== sides[1]);

  // The flip starts on the photo's own way round. A ratio chosen before the
  // photo's size was known is held to its whole pixels once it is.
  let sized = false;
  $effect.pre(() => {
    if (sized || !host.cropSize) return;
    sized = true;
    untrack(() => {
      portrait = H > W;
      if (ratio === null) return;
      // As large as it could be: as large as it can be now.
      if (r.w > W * 0.998 || r.h > H * 0.998) return fitRatio(ratio);
      const { w, h } = ratioSize(ratio, r.w, H);
      store({ x: clamp(r.x, 0, W - w), y: clamp(r.y, 0, H - h), w, h });
    });
  });

  /** A quarter turn turns the frame too: its ratio goes the other way round. */
  function turn(dir: 1 | -1) {
    portrait = !portrait;
    host.turnPhoto(dir);
  }

  type Px = { x: number; y: number; w: number; h: number };

  /** Keep the frame on whole pixels: each edge rounded, as the crop itself is. */
  function store(p: Px) {
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const w = Math.round(p.x + p.w) - x;
    const h = Math.round(p.y + p.h) - y;
    host.setCropRect({ x: x / W, y: y / H, w: w / W, h: h / H });
  }

  /** The largest frame of `rr` inside the photo, centred where the frame is. */
  function fitRatio(rr: number | null) {
    if (rr === null) return;
    const { w, h } = ratioSize(rr, W, H);
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    store({ x: clamp(cx - w / 2, 0, W - w), y: clamp(cy - h / 2, 0, H - h), w, h });
  }

  function pick(c: string) {
    choice = c;
    queueMicrotask(() => fitRatio(ratio));
  }

  function flip() {
    portrait = !portrait;
    queueMicrotask(() => fitRatio(ratio));
  }

  // Straightening: a finer grid, and what the turn cuts away, while it moves.
  let straightening = $state(false);
  let settled: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    void host.cropTilt.angle;
    if (untrack(() => mode) !== 'crop' || !opened) return;
    straightening = true;
    clearTimeout(settled);
    settled = setTimeout(() => (straightening = false), 900);
  });
  let opened = false;
  $effect(() => {
    opened = true;
    return () => clearTimeout(settled);
  });

  /** The photo as it came. */
  function reset() {
    choice = 'free';
    stopDrawing();
    host.resetCrop();
    portrait = H > W;
  }

  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

  // ---------------------------------------------------------------------
  // Dragging

  // The magnifier, for a finger: on the frame's corner or edge itself, not where
  // the finger holds it, or on the end of the line being drawn.
  let glass = $state.raw<{ x: number; y: number } | null>(null);
  const fingered = (e: PointerEvent) => !!host.tool?.magnifier && e.pointerType !== 'mouse';
  function lookAtFrame(e: PointerEvent, what: Grab) {
    if (!fingered(e) || what === 'move') return;
    const b = area.querySelector('.room')!.getBoundingClientRect();
    const x = what.includes('w') ? frame.x : what.includes('e') ? frame.x + frame.w : e.clientX - b.left;
    const y = what.includes('n') ? frame.y : what.includes('s') ? frame.y + frame.h : e.clientY - b.top;
    glass = { x, y };
  }

  type Grab = 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w';
  let grab: { what: Grab; x: number; y: number; start: Px; id: number } | null = null;
  let area: HTMLDivElement;

  function down(e: PointerEvent, what: Grab) {
    e.preventDefault();
    e.stopPropagation();
    grab = { what, x: e.clientX, y: e.clientY, start: { ...r }, id: e.pointerId };
    area.setPointerCapture(e.pointerId);
  }

  function move(e: PointerEvent) {
    e.stopPropagation();
    if (!grab || e.pointerId !== grab.id) return;
    const dx = (e.clientX - grab.x) / scale;
    const dy = (e.clientY - grab.y) / scale;
    const s = grab.start;
    // Smallest frame: about 40 screen pixels, and never under 1 photo pixel.
    const min = Math.max(1, 40 / scale);
    const w = grab.what;
    if (w === 'move') {
      store({ ...s, x: clamp(s.x + dx, 0, W - s.w), y: clamp(s.y + dy, 0, H - s.h) });
    } else if (w.length === 2) {
      // A corner: the opposite corner stays put.
      const sx = w[1] === 'e' ? 1 : -1;
      const sy = w[0] === 's' ? 1 : -1;
      const ax = sx > 0 ? s.x : s.x + s.w;
      const ay = sy > 0 ? s.y : s.y + s.h;
      const maxW = sx > 0 ? W - ax : ax;
      const maxH = sy > 0 ? H - ay : ay;
      let nw = ((sx > 0 ? s.x + s.w + dx : s.x + dx) - ax) * sx;
      let nh = ((sy > 0 ? s.y + s.h + dy : s.y + dy) - ay) * sy;
      if (ratio !== null) {
        // Follow whichever way the finger went further.
        nw = Math.max(nw, nh * ratio);
        nw = clamp(nw, min * Math.max(1, ratio), Math.min(maxW, maxH * ratio));
        ({ w: nw, h: nh } = ratioSize(ratio, nw, maxH));
      } else {
        nw = clamp(nw, min, maxW);
        nh = clamp(nh, min, maxH);
      }
      store({ x: sx > 0 ? ax : ax - nw, y: sy > 0 ? ay : ay - nh, w: nw, h: nh });
    } else if (ratio === null) {
      // An edge, free of a ratio.
      const p = { ...s };
      if (w === 'e') p.w = clamp(s.w + dx, min, W - s.x);
      if (w === 's') p.h = clamp(s.h + dy, min, H - s.y);
      if (w === 'w') {
        const x = clamp(s.x + dx, 0, s.x + s.w - min);
        p.w = s.x + s.w - x;
        p.x = x;
      }
      if (w === 'n') {
        const y = clamp(s.y + dy, 0, s.y + s.h - min);
        p.h = s.y + s.h - y;
        p.y = y;
      }
      store(p);
    }
    lookAtFrame(e, w);
  }

  function up(e: PointerEvent) {
    e.stopPropagation();
    if (grab && e.pointerId === grab.id) grab = glass = null;
  }

  // ---------------------------------------------------------------------
  // Guided upright, in Perspective: lines drawn along edges that should be
  // straight up or level (steep ones count as straight up). From two on, the
  // sliders are set to make them so, and can still be moved after. The lines
  // are kept in the level photo's pixels, only while this mode is open.

  let drawing = $state(false);
  let lines = $state<Line[]>([]);
  /** The line being drawn, in the tilted photo's pixels. */
  let pending = $state<{ id: number; line: Line } | null>(null);
  let note = $state<string | null>(null);
  let solving = $state(false);

  function stopDrawing() {
    drawing = false;
    lines = [];
    pending = glass = null;
    note = null;
  }

  function toMode(m: Mode) {
    if (m !== 'perspective') stopDrawing();
    mode = m;
    item = arm = null;
    lifted = false;
    // With no border there is nothing else to do yet.
    sizing = m === 'canvas' && paper.border.every((b) => !b) && !paper.inches && (paper.item ?? []).length < 2 && !layers.steps.some((s) => s.it);
  }

  const hint = $derived(
    note ??
      (solving
        ? 'Working it out…'
        : lines.length === 0
          ? 'Draw along two edges that should be straight up or level.'
          : lines.length === 1
            ? 'And one more.'
            : 'Draw more, or move the sliders.'),
  );

  /** A pointer's place in the tilted photo's pixels. */
  function place(e: PointerEvent): [number, number] {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return [(e.clientX - b.left - img.x) / scale, (e.clientY - b.top - img.y) / scale];
  }

  function lineDown(e: PointerEvent) {
    if (pending || solving) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const [x, y] = place(e);
    pending = { id: e.pointerId, line: [x, y, x, y] };
  }

  function lineMove(e: PointerEvent) {
    if (e.pointerId !== pending?.id) return;
    e.stopPropagation();
    pending.line = [pending.line[0], pending.line[1], ...place(e)];
    if (fingered(e)) glass = { x: img.x + pending.line[2] * scale, y: img.y + pending.line[3] * scale };
  }

  async function lineUp(e: PointerEvent) {
    if (e.pointerId !== pending?.id) return;
    e.stopPropagation();
    const l = $state.snapshot(pending.line) as Line;
    pending = glass = null;
    const back = invert(tilt);
    // A tap, or a stroke too short to have a direction: nothing.
    if (!back || Math.hypot(l[2] - l[0], l[3] - l[1]) * scale < 24) return;
    lines = [...lines, mapLine(back, l)].slice(-MAX_LINES);
    note = null;
    if (lines.length < 2) return;
    solving = true;
    try {
      await host.uprightFrom(lines.map((l) => mapLine(tilt, l)));
    } catch (err) {
      note = err instanceof Error ? err.message : String(err);
    } finally {
      solving = false;
    }
  }

  // ---------------------------------------------------------------------
  // The canvas. Its parts share what is in hand.

  const paper = $derived<Paper>(host.cropping?.paper ?? noPaper());
  const finished = $derived(host.paperPicture ?? null);
  const bare = $derived(host.paperSize ?? { w: px.w, h: px.h });
  const unit = $derived(host.paperUnit ?? 'in');
  let sizing = $state(false);
  let frameRatio = $state<'even' | [number, number] | null>(null);
  /** The shape or text in hand. */
  let item = $state<string | null>(first);
  let arm = $state<'rect' | 'ellipse' | 'loop' | null>(null);
  let lifted = $state(false);
  const setPaper = (p: Paper) => host.setCropPaper?.(p);
  /** What is on the canvas and what is in the photo, one list to the parts here. */
  const layers = $derived<Layers>({ paper, steps: host.cropSteps ?? [] });
  const view = $derived(
    host.setCropSteps && host.cropSize && host.cropping ? viewOf({ w: W, h: H }, host.stepTilt ?? tiltMatrix(host.cropTilt, W, H), cropRect(host.cropping.rect, W, H), bare) : null,
  );
  function setLayers(l: Layers, done: boolean) {
    if (l.paper !== paper) setPaper(l.paper);
    if (l.steps !== layers.steps || (done && l.steps.some((s) => s.it))) host.setCropSteps?.(l.steps, done);
  }
  /** Said on the stage for a moment. */
  let told = $state('');
  let quiet: ReturnType<typeof setTimeout> | undefined;
  function tell(what: string) {
    told = what;
    clearTimeout(quiet);
    quiet = setTimeout(() => (told = ''), 3500);
  }
  $effect(() => () => clearTimeout(quiet));
  /** The list stands beside the stage where there is room, and on a phone held
   *  sideways, where under it the picture would have none. */
  let wide = $state(0);
  let tall = $state(0);
  const beside = $derived(wide >= 860 || (wide >= 560 && wide > tall * 1.3));

  /** Cancel asks first, if there is something to lose. */
  let asking = $state(false);

  function key(e: KeyboardEvent) {
    // A value being typed: Enter is its own.
    const typing = (e.target instanceof HTMLInputElement && e.target.type !== 'range') || e.target instanceof HTMLTextAreaElement;
    if (e.key === 'Enter' && !typing) {
      e.preventDefault();
      if (mode === 'canvas' && sizing) sizing = false;
      else host.applyCrop();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (host.cropDirty && !asking) asking = true;
      else host.cancelCrop();
    }
  }

  const frame = $derived({ x: img.x + r.x * scale, y: img.y + r.y * scale, w: r.w * scale, h: r.h * scale });
  const CORNERS: Grab[] = ['nw', 'ne', 'sw', 'se'];
  const EDGES: Grab[] = ['n', 's', 'e', 'w'];

  /** A typed value, in range and on the slider's steps; else put back. */
  function typed(k: keyof Tilt, most: number, step: number, box: HTMLInputElement) {
    const v = box.value.trim() === '' ? NaN : Number(box.value);
    if (Number.isFinite(v)) host.setCropTilt({ [k]: onStep(clamp(v, -most, most), step) });
    box.value = String(host.cropTilt[k]);
  }

  /** 0.1 has no exact number: 3 * 0.1 is 0.30000000000000004. */
  const onStep = (v: number, step: number) => Number((Math.round(v / step) * step).toFixed(1)) + 0;
</script>

<svelte:window onkeydown={key} />

{#snippet slider(name: string, k: keyof Tilt, most: number, step: number)}
  {const v = $derived(host.cropTilt[k])}
  <!-- One place on the slider for each value it can have. -->
  <SliderRow
    {name}
    pos={Math.round((v + most) / step)}
    max={(2 * most) / step}
    defaultPos={most / step}
    middle
    value={String(v)}
    rest={v === 0}
    chars={5}
    field={{ type: 'number', min: -most, max: most, step, onchange: (box) => typed(k, most, step, box) }}
    oninput={(p) => host.setCropTilt({ [k]: onStep(p * step - most, step) })}
    onreset={() => host.setCropTilt({ [k]: 0 })}
  />
{/snippet}

{#snippet photo()}
  {#if drawn}
    <div
      class={['photo', { cut: mode === 'crop' && !straightening }]}
      style:left="{img.x}px"
      style:top="{img.y}px"
      style:width="{img.w}px"
      style:height="{img.h}px"
    >
      <img
        src={drawn.url}
        alt={host.cropResult === false ? 'The whole photo' : 'The whole result'}
        draggable="false"
        style:width="{drawn.w}px"
        style:height="{drawn.h}px"
        style:transform={drawn.transform}
      />
    </div>
  {:else if host.cropCover && host.cropSize}
    <!-- The stage's picture until then. It may be a crop: it lies in its
         own part of the photo. -->
    {const c = $derived(host.cropCover)}
    {const at = $derived(placed(c.spin ?? 0, null))}
    <div
      class="photo"
      style:left="{img.x}px"
      style:top="{img.y}px"
      style:width="{at.w}px"
      style:height="{at.h}px"
      style:transform={at.transform}
    >
      <!-- The small one under the larger: a phone may have to fetch or
           decode the larger one again, and would show nothing meanwhile. -->
      {#each new Set([c.under ?? c.url, c.url]) as src (src)}
        <img
          {src}
          alt=""
          draggable="false"
          style:left="{c.rect.x * 100}%"
          style:top="{c.rect.y * 100}%"
          style:width="{c.rect.w * 100}%"
          style:height="{c.rect.h * 100}%"
        />
      {/each}
    </div>
  {/if}
{/snippet}

{#snippet tray()}
  <CanvasTray {layers} {view} photo={bare} onlayers={setLayers} ontell={tell} noun={host.noun} bind:open={item} bind:arm bind:lifted disabled={sizing} />
{/snippet}

{#snippet kept(at: { w: number; h: number })}
  <!-- What the frame keeps, tilted; or the finished picture itself. -->
  {#if finished}
    <img class="whole" src={finished.url} alt="" draggable="false" />
  {:else if drawn && r.w && r.h}
    {const k = $derived(at.w / (r.w * scale))}
    <div class="photo" style:transform="scale({k}) translate({-r.x * scale}px, {-r.y * scale}px)">
      <img src={drawn.url} alt="" draggable="false" style:width="{drawn.w}px" style:height="{drawn.h}px" style:transform={drawn.transform} />
    </div>
  {/if}
{/snippet}

<!-- The stage's own gestures (zoom, hold for the original) stay out. -->
<div class="crop" bind:clientWidth={wide} bind:clientHeight={tall} onpointerdown={(e) => e.stopPropagation()} role="presentation">
  <div class="top">
  <div class="area" bind:this={area} onpointermove={move} onpointerup={up} onpointercancel={up} role="presentation">
    <div class="room" bind:clientWidth={aw} bind:clientHeight={ah}>
      {#if mode === 'canvas'}
        {#if host.cropSize}
          <CanvasStage {layers} {view} photo={bare} onlayers={setLayers} note={told} ontell={tell} {sizing} ratio={frameRatio} bind:open={item} bind:arm {lifted} {unit} held={host.heldStep ? { key: stepKey(host.heldStep.uid), opacity: host.heldStep.opacity } : null} onhold={(key) => host.holdCropStep?.(key === null ? null : idOf(key))}>
            {#snippet children(at)}{@render kept(at)}{/snippet}
          </CanvasStage>
        {/if}
      {:else}
        {@render photo()}
      {/if}
      {#if host.cropSize && mode !== 'canvas'}
        <div
          class={['frame', { fine: mode === 'crop' && straightening }]}
          style:left="{frame.x}px"
          style:top="{frame.y}px"
          style:width="{frame.w}px"
          style:height="{frame.h}px"
          onpointerdown={(e) => down(e, 'move')}
          role="button"
          tabindex="-1"
          aria-label="Crop frame: drag to move"
        >
          <span class="third v1"></span><span class="third v2"></span>
          <span class="third h1"></span><span class="third h2"></span>
          {#if ratio === null}
            {#each EDGES as g (g)}
              <span class="edge {g}" onpointerdown={(e) => down(e, g)} role="presentation"><i></i></span>
            {/each}
          {/if}
          {#each CORNERS as g (g)}
            <span class="corner {g}" onpointerdown={(e) => down(e, g)} role="presentation"><i></i></span>
          {/each}
        </div>
      {/if}
      {#if drawing}
        {const at = (l: Line) => ({ x1: img.x + l[0] * scale, y1: img.y + l[1] * scale, x2: img.x + l[2] * scale, y2: img.y + l[3] * scale })}
        <!-- Over the frame, whose handles wait. -->
        <div
          class="draw"
          role="presentation"
          onpointerdown={lineDown}
          onpointermove={lineMove}
          onpointerup={lineUp}
          onpointercancel={() => (pending = glass = null)}
        >
          <svg aria-hidden="true">
            {#each lines as l, i (i)}
              <line class="halo" {...at(mapLine(tilt, l))} />
              <line {...at(mapLine(tilt, l))} />
            {/each}
            {#if pending}
              <line class="halo" {...at(pending.line)} />
              <line class="new" {...at(pending.line)} />
            {/if}
          </svg>
        </div>
      {/if}
      <Magnifier at={glass} stage={{ w: aw, h: ah }}>
        {@render photo()}
        {#if drawing}
          <svg class="over" aria-hidden="true">
            {#if pending}
              <line class="new thin" x1={img.x + pending.line[0] * scale} y1={img.y + pending.line[1] * scale} x2={img.x + pending.line[2] * scale} y2={img.y + pending.line[3] * scale} />
            {/if}
          </svg>
        {:else}
          <div class="frame thin" style:left="{frame.x}px" style:top="{frame.y}px" style:width="{frame.w}px" style:height="{frame.h}px"></div>
        {/if}
      </Magnifier>
    </div>
  </div>
  {#if mode === 'canvas' && beside}<aside class="scroll-well">{@render tray()}</aside>{/if}
  </div>

  <div class="bar">
    {#if host.setCropResult && mode !== 'canvas'}
      <div class="row">
        <span class="lbl">{MODES.find((m) => m.id === mode)?.verb}</span>
        <div class="segmented" role="radiogroup" aria-label="Work on the photo or the result">
          <button
            role="radio"
            aria-checked={!host.cropResult}
            class={{ on: !host.cropResult }}
            onclick={() => host.setCropResult?.(false)}
            title="Before the glitch: it is made for what this leaves"
          >
            Photo
          </button>
          <button
            role="radio"
            aria-checked={!!host.cropResult}
            class={{ on: host.cropResult }}
            onclick={() => host.setCropResult?.(true)}
            title="After the glitch: it stays as it is"
          >
            Result
          </button>
        </div>
      </div>
    {/if}
    {#if mode === 'crop'}
      <div class="row">
        <div class="segmented" role="radiogroup" aria-label="Crop ratio">
          {#each CROP_RATIOS as c (c.id)}
            <button role="radio" aria-checked={choice === c.id} class={{ on: choice === c.id }} onclick={() => pick(c.id)}>
              {ratioLabel(c.sides, portrait)}
            </button>
          {/each}
        </div>
        <button
          class="icon"
          onclick={flip}
          disabled={!turnable}
          aria-label={portrait ? 'Make it landscape' : 'Make it portrait'}
          title={portrait ? 'Landscape' : 'Portrait'}
        >
          {#if portrait}<FlipVertical size={20} strokeWidth={1.75} />{:else}<FlipHorizontal size={20} strokeWidth={1.75} />{/if}
        </button>
      </div>
      <div class="tilts card">{@render slider('Straighten', 'angle', 45, 0.1)}</div>
    {:else if mode === 'canvas'}
      <CanvasSize {paper} photo={bare} onpaper={setPaper} bind:sizing bind:ratio={frameRatio} {unit} onunit={(u) => host.setPaperUnit?.(u)} />
      {#if !beside && !sizing}<div class="tray scroll-well">{@render tray()}</div>{/if}
    {:else}
      <div class="tilts two card">
        {@render slider('Vertical', 'vertical', 100, 1)}
        {@render slider('Horizontal', 'horizontal', 100, 1)}
      </div>
      <div class="row guides">
        <button class="plain" aria-pressed={drawing} onclick={() => (drawing ? stopDrawing() : (drawing = true))}>
          <PenLine size={16} strokeWidth={1.75} />
          {drawing ? 'Done' : 'Draw lines'}
        </button>
        {#if drawing}<span class="dim hint" aria-live="polite">{hint}</span>{/if}
      </div>
    {/if}
    {#if !(mode === 'canvas' && sizing)}
    <div class="row">
      <div class="segmented" role="radiogroup" aria-label="What to work on">
        {#each MODES as m (m.id)}
          <button role="radio" aria-checked={mode === m.id} class={{ on: mode === m.id }} onclick={() => toMode(m.id)}>{m.label}</button>
        {/each}
      </div>
      {#if mode === 'crop'}
        <button class="icon" onclick={() => turn(-1)} aria-label="Turn left" title="Turn left">
          <RotateCcw size={20} strokeWidth={1.75} />
        </button>
        <button class="icon" onclick={() => turn(1)} aria-label="Turn right" title="Turn right">
          <RotateCw size={20} strokeWidth={1.75} />
        </button>
      {/if}
    </div>
    <div class="row">
      <ConfirmKeys
        bind:asking
        flat
        title="Cancel"
        Icon={XMark}
        sure={!host.cropDirty}
        choices={[{ name: 'Drop the changes', title: 'Leave the crop as it was', act: () => host.cancelCrop() }]}
      />
      <button class="plain" onclick={reset} title="The photo as it came: no crop, turn, straightening, perspective or canvas">Reset</button>
      <span class="size dim">{#if host.cropSize && mode !== 'canvas'}{px.w}x{px.h}{/if}</span>
      <button class="button primary" onclick={() => host.applyCrop()}>{mode === 'canvas' ? 'Done' : 'Crop'}</button>
    </div>
    {/if}
  </div>
</div>

<style>
  .crop {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    z-index: 3;
    background: var(--stage, var(--bg));
  }

  .top {
    display: flex;
    flex: 1;
    min-height: 0;
  }

  /* The canvas's list: beside the stage where there is room, else over the keys. */
  aside {
    flex: none;
    box-sizing: border-box;
    width: min(340px, 45%);
    padding: calc(12px + var(--crop-head, env(safe-area-inset-top))) 14px 12px;
    overflow-y: auto;
    border-left: var(--hairline);
  }

  .tray {
    max-height: min(38vh, 340px);
    margin: 0 -12px;
    padding: 10px 12px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .area {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }

  /* Where the photo is fitted: on a phone the area runs on under the status
     bar (--crop-head, the app's), and the frame's top handles stay below it. */
  .room {
    position: absolute;
    inset: var(--crop-head, env(safe-area-inset-top)) 0 0;
  }

  .photo {
    position: absolute;
    transform-origin: 0 0;
    pointer-events: none;
  }

  /* Cropping, the photo is what the tilt leaves of it. */
  .photo.cut {
    overflow: hidden;
  }

  img {
    position: absolute;
    left: 0;
    top: 0;
    max-width: none;
    transform-origin: 0 0;
  }

  .whole {
    width: 100%;
    height: 100%;
  }

  /* The shade outside the frame is the frame's own shadow, clipped by the area. */
  .frame {
    position: absolute;
    box-shadow: 0 0 0 100vmax rgb(0 0 0 / 0.55);
    outline: 1px solid rgb(255 255 255 / 0.9);
    cursor: move;
  }

  /* A finer grid while straightening, for lining up an edge. */
  .frame.fine {
    background:
      repeating-linear-gradient(90deg, transparent 0 calc(100% / 8 - 1px), rgb(255 255 255 / 0.22) calc(100% / 8 - 1px) calc(100% / 8)),
      repeating-linear-gradient(180deg, transparent 0 calc(100% / 8 - 1px), rgb(255 255 255 / 0.22) calc(100% / 8 - 1px) calc(100% / 8));
  }

  .third {
    position: absolute;
    background: rgb(255 255 255 / 0.45);
    pointer-events: none;
  }

  .v1,
  .v2 {
    top: 0;
    bottom: 0;
    width: 1px;
  }

  .v1 {
    left: 33.333%;
  }

  .v2 {
    left: 66.667%;
  }

  .h1,
  .h2 {
    left: 0;
    right: 0;
    height: 1px;
  }

  .h1 {
    top: 33.333%;
  }

  .h2 {
    top: 66.667%;
  }

  /* Corners: a bold L inside a fingertip-sized target. */
  .corner {
    position: absolute;
    width: 44px;
    height: 44px;
    touch-action: none;
  }

  .corner i {
    position: absolute;
    width: 20px;
    height: 20px;
    border: 0 solid #fff;
  }

  .nw {
    left: -22px;
    top: -22px;
    cursor: nwse-resize;
  }

  .nw i {
    left: 19px;
    top: 19px;
    border-left-width: 3px;
    border-top-width: 3px;
  }

  .ne {
    right: -22px;
    top: -22px;
    cursor: nesw-resize;
  }

  .ne i {
    right: 19px;
    top: 19px;
    border-right-width: 3px;
    border-top-width: 3px;
  }

  .sw {
    left: -22px;
    bottom: -22px;
    cursor: nesw-resize;
  }

  .sw i {
    left: 19px;
    bottom: 19px;
    border-left-width: 3px;
    border-bottom-width: 3px;
  }

  .se {
    right: -22px;
    bottom: -22px;
    cursor: nwse-resize;
  }

  .se i {
    right: 19px;
    bottom: 19px;
    border-right-width: 3px;
    border-bottom-width: 3px;
  }

  /* Edges: a short bar in the middle of each side, with a wide target. */
  .edge {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    touch-action: none;
  }

  .edge i {
    background: #fff;
    border-radius: 2px;
  }

  .edge.n,
  .edge.s {
    left: 50%;
    width: 64px;
    height: 32px;
    margin-left: -32px;
    cursor: ns-resize;
  }

  .edge.n {
    top: -16px;
  }

  .edge.s {
    bottom: -16px;
  }

  .edge.n i,
  .edge.s i {
    width: 24px;
    height: 3px;
  }

  .edge.e,
  .edge.w {
    top: 50%;
    width: 32px;
    height: 64px;
    margin-top: -32px;
    cursor: ew-resize;
  }

  .edge.e {
    right: -16px;
  }

  .edge.w {
    left: -16px;
  }

  .edge.e i,
  .edge.w i {
    width: 3px;
    height: 24px;
  }

  .draw {
    position: absolute;
    inset: 0;
    cursor: crosshair;
    touch-action: none;
    z-index: 2;
  }

  svg {
    pointer-events: none;
  }

  .draw svg,
  .over {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  /* The accent on a dark halo: reads on any photo. */
  line {
    stroke: var(--accent);
    stroke-width: 2;
    stroke-linecap: round;
  }

  line.new {
    stroke-dasharray: 6 4;
  }

  /* In the magnifier, finer: these are drawn over twice their size there. */
  .thin {
    stroke-width: 0.8;
    outline-width: 0.5px;
  }

  line.halo {
    stroke: rgb(0 0 0 / 0.5);
    stroke-width: 4;
  }

  .bar {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px 12px var(--crop-foot, max(10px, env(safe-area-inset-bottom)));
    --under: var(--card);
    background: var(--bar);
    box-shadow: var(--raised);
    backdrop-filter: saturate(180%) blur(16px);
    border-top: var(--hairline);
  }

  .row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .row .segmented {
    flex: 1;
    min-width: 0;
  }

  .row .segmented button {
    padding-left: 4px;
    padding-right: 4px;
    font-size: 0.85rem;
  }

  .lbl {
    flex: none;
    font-size: 0.85rem;
    color: var(--fg-dim);
  }

  /* `card` is for the rows, which line up within one (rowfit.ts); it is not to
     look like one here. */
  .tilts.card {
    display: grid;
    gap: 0 20px;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: none;
    box-shadow: none;
  }

  /* Side by side where there is room, stacked on a phone. */
  .tilts.two {
    grid-template-columns: 1fr 1fr;
  }

  @media (max-width: 540px) {
    .tilts.two {
      grid-template-columns: 1fr;
    }
  }

  .guides {
    min-width: 0;
    min-height: 34px;
  }

  .guides button {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .hint {
    min-width: 0;
    font-size: 0.8rem;
    line-height: 1.25;
  }

  .size {
    flex: 1;
    text-align: center;
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
  }
</style>
