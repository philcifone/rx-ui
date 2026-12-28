<script lang="ts">
  // Editing a step's mask on the preview. Covers the stage: the mask itself,
  // drawn here as the engine draws it (maskview.ts), so what shows under a
  // finger is what renders; and a canvas of handles on top, the size of the
  // stage, not the picture, so handles stay sharp and finger-sized at any
  // zoom.
  //
  // The stage owns the gestures (two fingers always pinch and pan) and
  // hands this component the one-finger ones: down, move, up, cancel.
  //
  // What a gesture does depends on the active part (host.activeOp):
  // - brush: paint or erase a stroke, added when released.
  // - loop: one line drawn round something; when released it is a pen path.
  // - color: a tap adds the color there, a drag from it takes in more like it,
  //   and a pin drags to another color.
  // - ellipse: two handles on the ring set its length and width, one off it
  //   turns it (tapped twice, it levels; one on the ring makes it a circle).
  // - linear, radial: drag a handle to adjust it, or drag anywhere else to
  //   place it again. The setlist follows the drag uncommitted, so the
  //   preview keeps up, and the release is one undo step.
  // - rectangle: corners resize against the opposite corner, the handle
  //   above the top edge turns it (shift: 15 degree steps), inside moves it,
  //   and a drag outside draws it again at the same angle.
  // - pen: while drawing (host.penPlacing), each tap adds a point and a drag
  //   from it pulls out a handle that bends the sides into a curve; tapping
  //   the first point closes it. Afterwards points and the picked point's
  //   handles drag, a tap on a side adds a point, and inside moves it all.
  // - letters: a drag on them moves them, and the handle at their right makes the
  //   box they are set in wider.
  // Shapes that are not active show a pin; tapping a pin makes that part
  // active. What is dragged stops at the photo's edge, so it can always be
  // reached again; only a curve's handles may pass it.
  //
  // The brush is sized against the screen, as in Procreate: zoomed in, the
  // same setting paints a finer line on the photo. The size setting is its
  // size at fit.
  import { untrack } from 'svelte';
  import { TINTS, addPoint, dragEnds, grab, grabHandle, pinOf, roundCoord, shapeKey, type ColorPin, type Grab, type MaskOp, type Stroke } from './mask';
  import { MAX_COLORS, pinOn, widened } from './maskcolor';
  import { drawStroke, meet, softEdge, type Box, type Layer } from './maskdraw';
  import { letters } from './letters';
  import Magnifier from './Magnifier.svelte';
  import type { MaskHost } from './maskhost';
  import { MaskView, paintMask } from './maskview';
  import { boxOf, moved as movedTo, resized, type Words } from './paper';
  import {
    anchorPx,
    dragEllipse,
    dragRect,
    ellipseGeom,
    grabEllipse,
    grabEllipseHandle,
    grabPath,
    grabRect,
    grabRectHandle,
    handlesPx,
    insertPoint,
    loopPath,
    moveAll,
    moveHandle,
    movePoint,
    pathPin,
    pointAt,
    pullHandle,
    rectGeom,
    sides,
    stay,
    tapEllipse,
    type EllipseGrab,
    type EllipseOp,
    type PenGrab,
    type Pt,
    type RectGrab,
    type RectOp,
    type Side,
  } from './shapes';

  interface Props {
    /** The app's store. */
    host: MaskHost;
    /**
     * Where the whole photo sits on the stage (it may reach past the edges,
     * and past a crop): every mask position is a share of it.
     */
    rect: Box;
    /** The picture the steps work on, where a feather stops: the whole photo
     *  (photoRx crops last), or the crop (glitchRx crops first). */
    canvas?: Box;
    /** What is shown of it: the crop. */
    visible?: Box;
    /** The stage's size, in CSS pixels. */
    stage: { w: number; h: number };
    /** Out of sight for now: the original is being shown. */
    hidden?: boolean;
    /** The mouse cursor the stage should show. */
    cursor?: string;
  }

  let { host, rect, canvas = rect, visible = canvas, stage, hidden = false, cursor: cursorStyle = $bindable('default') }: Props = $props();

  let root = $state<HTMLDivElement>();
  let paint = $state<HTMLCanvasElement>();
  let guides = $state<HTMLCanvasElement>();
  const dpr = window.devicePixelRatio || 1;

  type Shape = Extract<MaskOp, { shape: 'linear' | 'radial' }>;
  type PathOp = Extract<MaskOp, { shape: 'path' }>;
  /** Components drawn on the photo with handles (and a pin when inactive). */
  type ColorOp = Extract<MaskOp, { shape: 'color' }>;
  type TextOp = Extract<MaskOp, { shape: 'text' }>;
  type Handled = TextOp | Shape | RectOp | EllipseOp | PathOp;
  const isShape = (op: MaskOp | null | undefined): op is Shape => op?.shape === 'linear' || op?.shape === 'radial';
  const isHandled = (op: MaskOp | null | undefined): op is Handled =>
    isShape(op) || op?.shape === 'rect' || op?.shape === 'ellipse' || op?.shape === 'path' || op?.shape === 'text';
  /** A plain copy of a path's points (the recipe's are reactive proxies). */
  const copyPoints = (op: PathOp) => $state.snapshot(op.points) as number[][];

  const uid = $derived(host.masking);
  const ops = $derived(host.maskTarget?.mask?.op ?? []);
  const active = $derived(host.activeOp === null ? null : (ops[host.activeOp] ?? null));
  const brushy = $derived(active?.shape === 'brush');
  /** A loop still to be drawn. */
  const looping = $derived(active?.shape === 'path' && !!active.loop && active.points.length < 3);
  /** Components with handles, with their geometry read here (sig) so a change redraws. */
  const shapes = $derived(ops.flatMap((op, i) => (isHandled(op) ? [{ i, op, sig: JSON.stringify(op) }] : [])));

  /** The stroke being drawn. */
  let live: Stroke | null = null;
  /**
   * A handle drag in progress, with the shape as it was when it began (so
   * each move starts from there, and a cancel puts it back).
   */
  type Drag = { index: number; start: Pt; moved: boolean } & (
    | { kind: 'ends'; grabbed: Grab; from: [number, number]; to: [number, number]; pin: 'from' | 'to' | null }
    | { kind: 'rect'; grab: RectGrab; orig: RectOp }
    | { kind: 'ellipse'; grab: EllipseGrab; orig: EllipseOp }
    // `far` once it is widened, in pixels: only a new color can be.
    | { kind: 'color'; pin: number; added: boolean; far: number; orig: ColorPin[] }
    | { kind: 'text'; wider: boolean; orig: TextOp }
    | { kind: 'loop'; line: Pt[] }
    | { kind: 'pen'; grab: PenGrab | { kind: 'place'; i: number }; orig: number[][] }
  );
  let drag: Drag | null = null;
  /** The ellipse's handle tapped last, and when: tapped again, it does more. */
  let tapped: { grab: EllipseGrab; at: number } | null = null;
  /**
   * A linear gradient's selected ends. A tap on an end selects it or lets
   * it go, a tap elsewhere lets both go; while both are selected, dragging
   * either moves the whole gradient (Phil, 2026-11-25).
   */
  let pins = $state({ from: false, to: false });
  $effect(() => {
    void host.activeOp;
    pins = { from: false, to: false };
  });
  /** Mouse position (CSS pixels), and the cursor for what it is over. */
  let cursor = $state<{ x: number; y: number } | null>(null);
  let hover = $state('default');

  const long = $derived(Math.max(rect.w, rect.h));
  /** The brush's size on the photo: its setting, shrunk by the zoom. */
  const brushSize = $derived(host.tool.size / host.view.z);

  // -------------------------------------------------------------------------
  // The mask on the screen

  /** At most this many pixels are drawn, so a big or dense screen stays
   *  quick: a mask is soft enough to be shown a little larger than drawn. */
  const MOST = window.matchMedia('(pointer: coarse)').matches ? 500_000 : 1_000_000;
  const scale = $derived(Math.min(dpr, Math.sqrt(MOST / Math.max(1, stage.w * stage.h))));
  const inPixels = (b: Box): Box => ({ x: b.x * scale, y: b.y * scale, w: b.w * scale, h: b.h * scale });

  /** A box on the stage, in shares of the photo. */
  const inShares = (b: Box): Box => ({ x: (b.x - rect.x) / rect.w, y: (b.y - rect.y) / rect.h, w: b.w / rect.w, h: b.h / rect.h });
  const lists = $derived($state.snapshot(host.maskLists) as MaskHost['maskLists']);
  /** The photo itself, or the picture as it reaches the step: on no step yet, a
   *  mask is shown as on a first one, which gets the photo. */
  const pictureOf = (original: boolean) => (original ? null : host.maskPictures.step) ?? host.maskPictures.original;
  /** A piece is being cut out: that is always from the photo itself. */
  const cutting = $derived(!!host.maskTarget?.number && !host.maskTarget.listed);
  const view = new MaskView(() => ({
    lists,
    picture: pictureOf,
    pictureOn: inShares(canvas),
    edges: (op) => host.maskEdges?.get(shapeKey(op)) ?? null,
    edgesOn: inShares(visible),
  }));
  /** Where the photo was when the mask was last drawn: while the view moves,
   *  that picture moves with it, and is drawn again once it rests. */
  let drawnAt = $state.raw<{ rect: Box; stage: { w: number; h: number }; visible: string } | null>(null);
  const moved = $derived.by(() => {
    if (!drawnAt) return undefined;
    const k = rect.w / drawnAt.rect.w;
    return `translate(${rect.x - drawnAt.rect.x * k}px, ${rect.y - drawnAt.rect.y * k}px) scale(${k})`;
  });
  /** With the mask hidden, the strokes just painted, until the picture shows
   *  them: something must follow the finger. */
  let fresh: Layer | null = null;
  let freshRev = 0;

  const shown = $derived(host.tool.show);
  /** A part of the canvas's pixels, drawn from the mask (or `fresh`). */
  function show(box: Box | null) {
    const ctx = paint?.getContext('2d');
    const from = shown ? view.mask : fresh;
    if (!ctx || !box?.w || !box.h || !from) return;
    const img = ctx.createImageData(box.w, box.h);
    paintMask(from, box, shown ? host.tool.look : 'color', host.tool.tint, img.data);
    ctx.putImageData(img, box.x, box.y);
  }

  /** Drawing the whole mask took long enough last time to be noticed. */
  let slow = false;
  const SLOW_MS = 100;
  function place() {
    if (!paint) return;
    const began = performance.now();
    const [w, h] = [Math.max(1, Math.round(stage.w * scale)), Math.max(1, Math.round(stage.h * scale))];
    paint.width = w;
    paint.height = h;
    // Snapped to whole pixels where it is cut, not where it lies.
    view.place(inPixels(rect), inPixels(canvas), meet({ x: 0, y: 0, w, h }, inPixels(visible)));
    fresh = null;
    drawnAt = { rect: { ...rect }, stage: { ...stage }, visible: JSON.stringify(visible) };
    show(view.area);
    slow = performance.now() - began > SLOW_MS;
  }

  /** Draw once the page has shown that the app is working: a big mask holds it
   *  up on a phone, and nothing new shows until it is done. Returns how to call
   *  it off. */
  function afterPaint(draw: () => void): () => void {
    const done = untrack(() => host.drawingMask?.());
    let t: ReturnType<typeof setTimeout> | undefined;
    const f = requestAnimationFrame(() => {
      t = setTimeout(() => {
        untrack(draw);
        done?.();
      });
    });
    return () => {
      cancelAnimationFrame(f);
      clearTimeout(t);
      done?.();
    };
  }

  const REST_MS = 90;
  $effect(() => {
    const [r, s, v] = [{ ...rect }, { ...stage }, JSON.stringify(visible)];
    if (!paint) return;
    const at = untrack(() => drawnAt);
    if (at && at.stage.w === s.w && at.stage.h === s.h) {
      if (at.visible === v && at.rect.x === r.x && at.rect.y === r.y && at.rect.w === r.w && at.rect.h === r.h) return;
      // A stroke is not redrawn under the finger.
      let stop: (() => void) | undefined;
      const t = setTimeout(() => (slow ? (stop = afterPaint(place)) : untrack(place)), REST_MS);
      return () => {
        clearTimeout(t);
        stop?.();
      };
    }
    if (at) return untrack(place);
    // Opening: the screen shows first, and the mask right after.
    return afterPaint(place);
  });

  // The mask changed: only what differs is drawn.
  const plain = $derived($state.snapshot(ops) as MaskOp[]);
  const invert = $derived(!!host.maskTarget?.mask?.invert);
  $effect(() => {
    const [now, inv] = [plain, invert];
    // The named masks and pieces it uses may have changed instead.
    void lists;
    untrack(() => show(view.update(now, inv)));
  });
  // A picture that parts read arrived.
  $effect(() => {
    if (!host.maskPictures.original && !host.maskPictures.step) return;
    untrack(() => {
      view.reread();
      show(view.area);
    });
  });
  // The letters of a text part came.
  $effect(() => {
    letters.arrived();
    if (!untrack(() => plain.length)) return;
    untrack(() => {
      view.reread();
      show(view.area);
      redrawGuides();
    });
  });
  // Refined parts came. Not under a finger: they are there when it lifts.
  $effect(() => {
    if (!host.maskEdges?.size) return;
    untrack(() => !live && show(view.settle()));
  });
  // Another view or color, or none.
  $effect(() => {
    void [shown, host.tool.look, host.tool.tint];
    untrack(() => {
      paint?.getContext('2d')?.clearRect(0, 0, paint.width, paint.height);
      fresh = null;
      show(view.area);
    });
  });
  $effect(() => {
    if (host.imageRevision < freshRev || !fresh || live) return;
    fresh = null;
    paint?.getContext('2d')?.clearRect(0, 0, paint.width, paint.height);
  });

  /** The stroke so far, on the mask or, with that hidden, alone. */
  function showStroke(from: number) {
    if (!live || host.activeOp === null) return;
    if (shown) return show(view.stroke(host.activeOp, live));
    fresh ??= { ...view.area, v: new Float32Array(view.area.w * view.area.h) };
    show(drawStroke(fresh, live, inPixels(rect), Math.max(0, from - 1)));
  }

  // -------------------------------------------------------------------------
  // Handles

  $effect(() => {
    if (!guides) return;
    guides.width = Math.max(1, Math.round(stage.w * dpr));
    guides.height = Math.max(1, Math.round(stage.h * dpr));
    untrack(redrawGuides);
  });

  // The picture moved (zoom or pan): draw them where it now is.
  $effect(() => {
    void [rect.x, rect.y, rect.w, rect.h];
    redrawGuides();
  });

  // Handles follow the shapes, the selection and the pen's state.
  $effect(() => {
    void shapes;
    void host.activeOp;
    void host.penPoint;
    void host.penPlacing;
    void [pins.from, pins.to, HANDLE, colorSig, host.colorPin, host.tool.pins];
    redrawGuides();
  });

  const colorSig = $derived(active?.shape === 'color' ? JSON.stringify(active.color ?? []) : '');

  /** Gruvbox bright green, which reads on photos in either theme; bright
   *  yellow over a green mask. */
  const HANDLE = $derived(shown && host.tool.look === 'color' && host.tool.tint === 'green' ? `rgb(${TINTS.yellow.join(' ')})` : 'rgb(184 187 38)');
  const SHADOW = 'rgb(0 0 0 / 0.65)';

  function redrawGuides() {
    const ctx = guides?.getContext('2d');
    if (!ctx || !guides) return;
    ctx.clearRect(0, 0, guides.width, guides.height);
    ctx.save();
    ctx.scale(dpr, dpr); // draw in CSS pixels
    drawGuides(ctx);
    ctx.restore();
  }

  /** In the magnifier: finer lines, and no handles, which would lie over the
   *  very spot looked at. */
  let bare = false;
  const fine = (w: number) => (bare ? w / 1.8 : w);

  function drawGuides(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(rect.x, rect.y); // from the picture's top-left corner
    ctx.shadowColor = SHADOW;
    ctx.shadowBlur = 3;
    for (const s of shapes) {
      if (s.i !== host.activeOp) !bare && drawPin(ctx, s.op);
      else if (s.op.shape === 'rect') drawRect(ctx, s.op);
      else if (s.op.shape === 'ellipse') drawEllipse(ctx, s.op);
      else if (s.op.shape === 'path') drawPath(ctx, s.op);
      else if (s.op.shape === 'text') drawText(ctx, s.op);
      else drawHandles(ctx, s.op);
    }
    if (active?.shape === 'color') drawColors(ctx, active);
    if (drag?.kind === 'loop') drawLoop(ctx, drag.line);
    ctx.restore();
  }

  /** A round handle: filled for the main one, hollow for the other; a ring when selected. */
  function dot(ctx: CanvasRenderingContext2D, x: number, y: number, filled: boolean, selected = false) {
    if (bare) return;
    if (selected) {
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, 2 * Math.PI);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = HANDLE;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, 2 * Math.PI);
    ctx.fillStyle = filled ? HANDLE : 'white';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = filled ? 'white' : HANDLE;
    ctx.stroke();
  }

  function drawHandles(ctx: CanvasRenderingContext2D, op: Shape) {
    const [w, h] = [rect.w, rect.h];
    const [ax, ay] = [op.from[0] * w, op.from[1] * h];
    const [bx, by] = [op.to[0] * w, op.to[1] * h];
    ctx.strokeStyle = HANDLE;
    ctx.lineWidth = fine(2);
    ctx.beginPath();
    if (op.shape === 'radial') {
      ctx.arc(ax, ay, Math.hypot(bx - ax, by - ay), 0, 2 * Math.PI);
      ctx.stroke();
    } else {
      // Lines across the picture at both ends, square to the drag, like
      // Lightroom's linear gradient guides: solid where it is full, dashed
      // where it has faded out.
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const [nx, ny] = [(-(by - ay) / len) * 2 * long, ((bx - ax) / len) * 2 * long];
      ctx.moveTo(ax - nx, ay - ny);
      ctx.lineTo(ax + nx, ay + ny);
      ctx.stroke();
      ctx.beginPath();
      ctx.setLineDash([6, 5]);
      ctx.moveTo(bx - nx, by - ny);
      ctx.lineTo(bx + nx, by + ny);
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const linear = op.shape === 'linear';
    dot(ctx, ax, ay, true, linear && pins.from);
    dot(ctx, bx, by, false, linear && pins.to);
  }

  function drawRect(ctx: CanvasRenderingContext2D, op: RectOp) {
    const g = rectGeom(op, rect.w, rect.h);
    ctx.strokeStyle = HANDLE;
    ctx.lineWidth = fine(2);
    ctx.beginPath();
    g.corners.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.moveTo(...g.top);
    ctx.lineTo(...g.rotate);
    ctx.stroke();
    for (const [x, y] of g.corners) dot(ctx, x, y, false);
    dot(ctx, g.rotate[0], g.rotate[1], true);
  }

  /** A text's box, and the handle at its right. */
  const asItem = (op: TextOp): Words => ({ kind: 'text', color: '', words: op.words, font: op.font, size: op.size, at: op.at, width: op.width });
  function textGeom(op: TextOp) {
    const box = boxOf(asItem(op), rect, letters.of(op)?.sketch.height);
    return { box, wider: [box.x + box.w, box.y + box.h / 2] as Pt };
  }
  function drawText(ctx: CanvasRenderingContext2D, op: TextOp) {
    const { box, wider } = textGeom(op);
    ctx.strokeStyle = HANDLE;
    ctx.lineWidth = fine(2);
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(box.x, box.y, box.w, box.h);
    ctx.setLineDash([]);
    dot(ctx, ...wider, false);
  }
  /** What a press takes hold of: the handle, or anywhere on the box. */
  function grabText(op: TextOp, p: Pt, tol: number): 'wider' | 'move' | null {
    const { box, wider } = textGeom(op);
    if (Math.hypot(p[0] - wider[0], p[1] - wider[1]) < tol) return 'wider';
    const m = tol / 3;
    return p[0] > box.x - m && p[0] < box.x + box.w + m && p[1] > box.y - m && p[1] < box.y + box.h + m ? 'move' : null;
  }

  /** The stage, from the picture's top-left corner. */
  const room = $derived({ x: -rect.x, y: -rect.y, w: stage.w, h: stage.h });

  function drawEllipse(ctx: CanvasRenderingContext2D, op: EllipseOp) {
    const g = ellipseGeom(op, rect.w, rect.h, room);
    ctx.strokeStyle = HANDLE;
    ctx.lineWidth = fine(2);
    ctx.beginPath();
    ctx.ellipse(...g.centre, Math.max(1, g.hu), Math.max(1, g.hv), ((op.angle ?? 0) * Math.PI) / 180, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(...g.stem);
    ctx.lineTo(...g.turn);
    ctx.stroke();
    ctx.setLineDash([]);
    dot(ctx, ...g.long, false);
    dot(ctx, ...g.wide, false);
    dot(ctx, ...g.turn, true);
  }

  /** The colors taken, each a pin where it was found. */
  function drawColors(ctx: CanvasRenderingContext2D, op: ColorOp) {
    const list = op.color ?? [];
    if (host.tool.pins) {
      list.forEach((c, i) => {
        const on = i === host.colorPin;
        const [x, y] = [c.at[0] * rect.w, c.at[1] * rect.h];
        ctx.beginPath();
        ctx.arc(x, y, on ? 11 : 8, 0, 2 * Math.PI);
        ctx.fillStyle = `rgb(${c.rgb.join(' ')})`;
        ctx.fill();
        ctx.lineWidth = on ? 3 : 2;
        ctx.strokeStyle = 'white';
        ctx.stroke();
        if (!on) return;
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, 2 * Math.PI);
        ctx.lineWidth = fine(2);
        ctx.strokeStyle = HANDLE;
        ctx.stroke();
      });
    }
    // How far it is being widened.
    if (drag?.kind === 'color' && drag.far) {
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = fine(2);
      ctx.strokeStyle = 'white';
      ctx.beginPath();
      ctx.arc(...drag.start, drag.far, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  /** The line so far, and how it will close. */
  function drawLoop(ctx: CanvasRenderingContext2D, line: Pt[]) {
    ctx.strokeStyle = HANDLE;
    ctx.lineWidth = fine(2.5);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    line.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
    ctx.stroke();
    ctx.setLineDash([5, 6]);
    ctx.lineWidth = fine(1.5);
    ctx.beginPath();
    ctx.moveTo(...line[line.length - 1]);
    ctx.lineTo(...line[0]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** Trace sides as one line (curves as Beziers, as the server fills them). */
  function trace(ctx: CanvasRenderingContext2D, ss: Side[]) {
    if (!ss.length) return;
    ctx.beginPath();
    ctx.moveTo(...ss[0].a);
    for (const s of ss) {
      if (s.curved) ctx.bezierCurveTo(...s.b, ...s.c, ...s.d);
      else ctx.lineTo(...s.d);
    }
    ctx.stroke();
  }

  function drawPath(ctx: CanvasRenderingContext2D, op: PathOp) {
    const [w, h] = [rect.w, rect.h];
    const pts = op.points;
    const placing = host.penPlacing;
    ctx.strokeStyle = HANDLE;
    ctx.lineWidth = fine(2);
    trace(ctx, sides(pts, w, h, !placing));
    // While drawing, the side that will close it, dashed.
    if (placing && pts.length >= 2) {
      ctx.setLineDash([6, 5]);
      trace(ctx, sides(pts, w, h).slice(-1));
      ctx.setLineDash([]);
    }
    // The picked point's handles.
    const i = host.penPoint;
    const hs = i !== null && pts[i] ? handlesPx(pts[i], w, h) : null;
    if (hs && i !== null) {
      const a = anchorPx(pts[i], w, h);
      ctx.lineWidth = fine(1.5);
      ctx.beginPath();
      ctx.moveTo(...hs.in);
      ctx.lineTo(...a);
      ctx.lineTo(...hs.out);
      ctx.stroke();
      for (const [x, y] of bare ? [] : [hs.in, hs.out]) {
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, 2 * Math.PI);
        ctx.fillStyle = HANDLE;
        ctx.fill();
      }
    }
    // Points as squares, as pen tools draw them; the first is larger while
    // it can close the path.
    if (bare) return;
    pts.forEach((q, k) => {
      const [x, y] = anchorPx(q, w, h);
      const r = placing && k === 0 && pts.length >= 3 ? 7.5 : 5;
      ctx.fillStyle = k === i ? HANDLE : 'white';
      ctx.strokeStyle = k === i ? 'white' : HANDLE;
      ctx.lineWidth = fine(2);
      ctx.beginPath();
      ctx.rect(x - r, y - r, 2 * r, 2 * r);
      ctx.fill();
      ctx.stroke();
    });
  }

  /** Where an inactive component's pin sits, if it has one yet. */
  function pinFor(op: Handled): Pt | null {
    if (op.shape === 'rect' || op.shape === 'ellipse') return rectGeom(op, rect.w, rect.h).centre;
    if (op.shape === 'path') return pathPin(op.points, rect.w, rect.h);
    if (op.shape === 'text') {
      const { box } = textGeom(op);
      return [box.x + box.w / 2, box.y + box.h / 2];
    }
    return pinOf(op, rect.w, rect.h);
  }

  function drawPin(ctx: CanvasRenderingContext2D, op: Handled) {
    const at = pinFor(op);
    if (!at) return;
    const [x, y] = at;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, 2 * Math.PI);
    ctx.fillStyle = 'white';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, 2 * Math.PI);
    ctx.fillStyle = 'rgb(40 40 40)';
    ctx.fill();
    ctx.shadowBlur = 3;
  }

  /** The inactive component whose pin is under `p`, if any. */
  function pinAt(p: [number, number], tol: number): number | null {
    let best: number | null = null;
    let bestD = Math.max(tol, 10);
    for (const s of shapes) {
      const pin = s.i === host.activeOp ? null : pinFor(s.op);
      if (!pin) continue;
      const [x, y] = pin;
      const d = Math.hypot(p[0] - x, p[1] - y);
      if (d < bestD) [best, bestD] = [s.i, d];
    }
    return best;
  }

  /** Hit tolerance: fingers are bigger than mouse pointers. */
  const tolerance = (e: PointerEvent) => (e.pointerType === 'touch' ? 22 : 10);
  /** The stage point of an event. */
  function onStage(e: PointerEvent): { x: number; y: number } {
    const b = root!.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  }
  /** The event's position from the picture's top-left corner, in CSS pixels. */
  function at(e: PointerEvent): [number, number] {
    const p = onStage(e);
    return [p.x - rect.x, p.y - rect.y];
  }

  /** A finger or the mouse button went down on the stage. */
  export function down(e: PointerEvent) {
    if (e.button !== 0 || !uid || !root) return;
    const p = at(e);
    const tol = tolerance(e);
    if (active?.shape === 'brush') {
      live = {
        ...(host.tool.tool === 'erase' ? { erase: true } : {}),
        size: roundSize(brushSize),
        hardness: host.tool.hardness,
        ...(host.tool.flow < 1 ? { flow: host.tool.flow } : {}),
        // Only a pen feels how hard it is pressed.
        ...(e.pointerType === 'pen' && host.tool.pen ? { pressure: [force(e)], press: host.tool.press } : {}),
        points: [roundCoord(p[0] / rect.w), roundCoord(p[1] / rect.h)],
      };
      freshRev = Infinity;
      cursor = onStage(e);
      showStroke(0);
      if (fingered(e)) lookBrush();
      return;
    }
    const index = host.activeOp;
    if (looping && index !== null) {
      const pin = pinAt(p, tol);
      if (pin !== null) return host.selectComponent(uid, pin);
      drag = { kind: 'loop', index, start: clampTo(p), moved: false, line: [clampTo(p)] };
      return;
    }
    if (active?.shape === 'color' && index !== null) return colorDown(active, index, p, tol, e);
    if (active?.shape === 'path' && index !== null) return penDown(active, index, p, tol);
    // The active shape's handle dots first, then other components' pins,
    // then the rest of the active shape (its ring, lines or inside), then
    // drawing it again.
    const [w, h] = [rect.w, rect.h];
    const handle = isShape(active)
      ? grabHandle(active, p, w, h, tol)
      : active?.shape === 'rect'
        ? grabRectHandle(active, p, w, h, tol)
        : active?.shape === 'ellipse'
          ? grabEllipseHandle(ellipseGeom(active, w, h, room), p, tol)
          : active?.shape === 'text' && grabText(active, p, tol) === 'wider'
            ? 'wider'
            : null;
    if (!handle) {
      const pin = pinAt(p, tol);
      if (pin !== null) return host.selectComponent(uid, pin);
    }
    if (index === null) return;
    const base = { index, start: p, moved: false };
    const drawn = clampTo(p); // a new shape starts on the photo
    if (isShape(active)) {
      let grabbed = (handle as Grab | null) ?? grab(active, p, w, h, tol);
      // An end handle itself (not its line) can be tapped to select it.
      const pin = active.shape === 'linear' && (handle === 'from' || handle === 'to') ? handle : null;
      if (pin && pins.from && pins.to) grabbed = 'move';
      drag = { ...base, ...(grabbed === 'draw' ? { start: drawn } : {}), kind: 'ends', grabbed, from: [...active.from], to: [...active.to], pin };
    } else if (active?.shape === 'rect') {
      const g = (handle as RectGrab | null) ?? grabRect(active, p, w, h, tol);
      drag = { ...base, ...(g.kind === 'draw' ? { start: drawn } : {}), kind: 'rect', grab: g, orig: $state.snapshot(active) as RectOp };
    } else if (active?.shape === 'ellipse') {
      const g = grabEllipse(ellipseGeom(active, w, h, room), p, tol);
      drag = { ...base, ...(g === 'draw' ? { start: drawn } : {}), kind: 'ellipse', grab: g, orig: $state.snapshot(active) as EllipseOp };
    } else if (active?.shape === 'text') {
      const g = grabText(active, p, tol);
      if (g) drag = { ...base, kind: 'text', wider: g === 'wider', orig: $state.snapshot(active) as TextOp };
    }
  }

  /** How hard a pen presses, 0 to 1: full well before it hurts. */
  const force = (e: PointerEvent) => Math.round(Math.min(1, e.pressure * 1.25) * 1000) / 1000;

  /** The color of the photo under `p`, as the part `op` reads it. */
  function colorUnder(op: ColorOp, p: Pt): { rgb: [number, number, number]; at: [number, number] } | null {
    const q = clampTo(p);
    const from = pictureOf(!!op.original || cutting);
    const [x, y] = [(q[0] + rect.x - canvas.x) / canvas.w, (q[1] + rect.y - canvas.y) / canvas.h];
    if (!from || x < 0 || y < 0 || x > 1 || y > 1) return null;
    return { rgb: from.colorAt(x, y), at: [roundCoord(q[0] / rect.w), roundCoord(q[1] / rect.h)] };
  }

  /** A press while a color range is active: on a pin, or on another color. */
  function colorDown(op: ColorOp, index: number, p: Pt, tol: number, e: PointerEvent) {
    const orig = ($state.snapshot(op.color) ?? []) as ColorPin[];
    let near = -1;
    let best = tol;
    if (host.tool.pins) {
      orig.forEach((c, i) => {
        const d = Math.hypot(c.at[0] * rect.w - p[0], c.at[1] * rect.h - p[1]);
        if (d < best) [near, best] = [i, d];
      });
    }
    const base = { kind: 'color' as const, index, start: p, moved: false, far: 0, orig };
    if (near >= 0) {
      host.colorPin = near;
      drag = { ...base, pin: near, added: false };
      return;
    }
    const other = pinAt(p, tol);
    if (other !== null) return host.selectComponent(uid!, other);
    const found = orig.length < MAX_COLORS ? colorUnder(op, p) : null;
    if (!found) return;
    host.updateMaskOp(uid!, index, { color: [...orig, pinOn(found.rgb, found.at)] }, false);
    host.colorPin = orig.length;
    drag = { ...base, pin: orig.length, added: true };
    cursor = onStage(e);
    glass = { ...cursor, rgb: found.rgb, beside: e.pointerType === 'mouse' };
  }

  /** The colors while a drag is at `p`: a new one widens, a pin moves. */
  function colorMove(d: Extract<Drag, { kind: 'color' }>, p: Pt, beside: boolean) {
    if (active?.shape !== 'color') return;
    const now = ($state.snapshot(active.color) ?? []) as ColorPin[];
    if (d.added) {
      d.far = Math.hypot(p[0] - d.start[0], p[1] - d.start[1]);
      now[d.pin] = widened(now[d.pin], (d.far - 7) / (long * 0.4));
      glass = null;
    } else {
      const was = d.orig[d.pin].at;
      const to: Pt = [was[0] * rect.w + p[0] - d.start[0], was[1] * rect.h + p[1] - d.start[1]];
      const found = colorUnder(active, to);
      if (!found) return;
      now[d.pin] = pinOn(found.rgb, found.at, d.orig[d.pin]);
      cursor = { x: found.at[0] * rect.w + rect.x, y: found.at[1] * rect.h + rect.y };
      glass = { ...cursor, rgb: found.rgb, beside };
    }
    host.updateMaskOp(uid!, d.index, { color: now }, false);
  }

  /** A press while a pen path is active. */
  function penDown(op: PathOp, index: number, p: Pt, tol: number) {
    const [w, h] = [rect.w, rect.h];
    const pts = copyPoints(op);
    const base = { kind: 'pen' as const, index, start: p, moved: false, orig: pts };
    if (host.penPlacing) {
      const hit = pointAt(pts, p, w, h, tol);
      // Tapping the first point closes the path.
      if (hit === 0 && pts.length >= 3) {
        host.finishPen();
        return;
      }
      if (hit !== null) {
        host.penPoint = hit;
        drag = { ...base, grab: { kind: 'point', i: hit } };
        return;
      }
      // A new point; a drag from it pulls out its handle (see move).
      p = clampTo(p);
      host.setPenPoints([...pts, [roundCoord(p[0] / w), roundCoord(p[1] / h)]], false);
      host.penPoint = pts.length;
      drag = { ...base, start: p, grab: { kind: 'place', i: pts.length } };
      return;
    }
    const g = grabPath(pts, p, w, h, tol, host.penPoint);
    // Points and handles come before other components' pins; a side or
    // the inside after them.
    if (g.kind !== 'point' && g.kind !== 'handle') {
      const pin = pinAt(p, tol);
      if (pin !== null) return host.selectComponent(uid!, pin);
    }
    if (g.kind === 'none') {
      host.penPoint = null;
      return;
    }
    if (g.kind === 'point' || g.kind === 'handle') host.penPoint = g.i;
    drag = { ...base, grab: g };
  }

  /** The path's points while a pen drag is at `p`. */
  function penDragged(d: Extract<Drag, { kind: 'pen' }>, p: Pt): number[][] {
    const [w, h] = [rect.w, rect.h];
    const [dx, dy] = [p[0] - d.start[0], p[1] - d.start[1]];
    const g = d.grab;
    switch (g.kind) {
      case 'place':
        return pullHandle([...d.orig, [roundCoord(d.start[0] / w), roundCoord(d.start[1] / h)]], g.i, p, w, h);
      case 'point':
        return movePoint(d.orig, g.i, dx, dy, w, h);
      case 'handle':
        return moveHandle(d.orig, g.i, g.end, p, w, h);
      default:
        // A side or the inside: the whole path moves.
        return moveAll(d.orig, dx, dy, w, h);
    }
  }

  /** Where a drag has got to, held so that nothing it moves leaves the photo. */
  function onPhoto(d: Drag, p: Pt): Pt {
    const [w, h] = [rect.w, rect.h];
    const px = (q: number[]): Pt => [q[0] * w, q[1] * h];
    let pts: Pt[] = [];
    if (d.kind === 'ends') {
      const g = d.grabbed;
      pts = g === 'move' ? [px(d.from), px(d.to)] : g === 'from' ? [px(d.from)] : [];
      // A ring is held by any point of it, and an end about the other end:
      // those follow the pointer itself.
    } else if (d.kind === 'rect') {
      if (d.grab.kind === 'rotate') return p;
      if (d.grab.kind === 'move') pts = rectGeom(d.orig, w, h).corners;
    } else if (d.kind === 'ellipse') {
      if (d.grab === 'turn') return p;
      // By its middle: one round the whole photo must still move.
      if (d.grab === 'move') pts = [px(d.orig.center)];
    } else if (d.kind === 'pen') {
      const g = d.grab;
      if (g.kind === 'handle' || g.kind === 'place') return p;
      pts = (g.kind === 'point' ? [d.orig[g.i]] : d.orig).map(px);
    }
    if (!pts.length) return clampTo(p);
    const [dx, dy] = stay(pts, p[0] - d.start[0], p[1] - d.start[1], w, h);
    return [d.start[0] + dx, d.start[1] + dy];
  }
  const clampTo = (p: Pt): Pt => [Math.min(rect.w, Math.max(0, p[0])), Math.min(rect.h, Math.max(0, p[1]))];

  /** A move, with or without a button down (the mouse shows the brush). */
  export function move(e: PointerEvent) {
    if (!root) return;
    const p = at(e);
    if (e.pointerType === 'mouse' || live) cursor = onStage(e);
    if (e.pointerType === 'mouse' && !live && !drag) hover = hoverAt(p);
    if (live) {
      // Coalesced events carry every sample since the last frame: smoother
      // strokes from fast hands (and Apple Pencil).
      const events = e.getCoalescedEvents?.() ?? [e];
      const from = live.points.length / 2;
      const minPx = Math.max(1.5, live.size * long * 0.1);
      for (const ev of events.length ? events : [e]) {
        const [x, y] = at(ev);
        const had = live.points.length;
        addPoint(live.points, x / rect.w, y / rect.h, minPx, rect.w, rect.h);
        if (!live.pressure) continue;
        if (live.points.length > had) live.pressure.push(force(ev));
        // A pen lands lightly: a dab is as strong as it was ever pressed.
        else if (had === 2) live.pressure[0] = Math.max(live.pressure[0], force(ev));
      }
      showStroke(from);
      if (glass) lookBrush();
    } else if (drag?.kind === 'loop') {
      for (const ev of e.getCoalescedEvents?.() ?? [e]) {
        const q = clampTo(at(ev));
        const last = drag.line[drag.line.length - 1];
        if (Math.hypot(q[0] - last[0], q[1] - last[1]) >= 2) drag.line.push(q);
      }
      redrawGuides();
      lookAt(e, drag, drag.line[drag.line.length - 1]);
    } else if (drag && uid) {
      // A few pixels of wobble is still a tap.
      if (!drag.moved && Math.hypot(p[0] - drag.start[0], p[1] - drag.start[1]) < 4) return;
      drag.moved = true;
      if (drag.kind === 'color') return colorMove(drag, p, e.pointerType === 'mouse');
      if (drag.kind === 'text') {
        const was = asItem(drag.orig);
        const [dx, dy] = [p[0] - drag.start[0], p[1] - drag.start[1]];
        host.updateMaskOp(uid, drag.index, drag.wider ? { width: resized(was, dx, dy, rect).width } : { at: movedTo(was, dx, dy, rect).at }, false);
        return;
      }
      const to = onPhoto(drag, p);
      if (drag.kind === 'ellipse') {
        host.updateMaskOp(uid, drag.index, dragEllipse(drag.grab, drag.orig, drag.start, to, rect.w, rect.h, e.shiftKey), false);
      } else if (drag.kind === 'ends') {
        const ends = dragEnds(drag.grabbed, drag.from, drag.to, drag.start, to, rect.w, rect.h);
        host.updateMaskOp(uid, drag.index, ends, false);
      } else if (drag.kind === 'rect') {
        host.updateMaskOp(uid, drag.index, dragRect(drag.grab, drag.orig, drag.start, to, rect.w, rect.h, e.shiftKey), false);
      } else {
        host.setPenPoints(penDragged(drag, to), false);
      }
      lookAt(e, drag, to);
    }
  }

  export function up(e: PointerEvent) {
    glass = null;
    if (!root) return;
    if (live) {
      const stroke = live;
      live = null;
      if (e.pointerType !== 'mouse') cursor = null;
      if (uid && host.activeOp !== null) {
        // A tap on a pin picks that part rather than leaving a dab.
        const pin = stroke.points.length === 2 ? pinAt(at(e), tolerance(e)) : null;
        if (pin !== null) {
          dropStroke();
          host.selectComponent(uid, pin);
        } else {
          // Added to the mask as it was painted: nothing moves on screen.
          host.addStroke(uid, host.activeOp, stroke);
          freshRev = host.revision;
        }
      }
    } else if (drag && uid) {
      const d = drag;
      drag = null;
      if (d.kind === 'pen') return penUp(d);
      if (d.kind === 'loop') {
        const points = loopPath(d.line, rect.w, rect.h);
        if (points) host.setPenPoints(points);
        return redrawGuides();
      }
      if (d.kind === 'color') {
        if (e.pointerType !== 'mouse') cursor = null;
        if (d.added || d.moved) host.commit();
        return redrawGuides();
      }
      if (d.kind === 'ellipse' && !d.moved) return ellipseTap(d);
      if (!d.moved) {
        // A tap on a linear gradient's end selects it or lets it go; a tap
        // anywhere else lets both go.
        if (d.kind === 'ends') {
          if (d.pin) pins = { ...pins, [d.pin]: !pins[d.pin] };
          else if (d.grabbed === 'draw') pins = { from: false, to: false };
        }
        return;
      }
      // Drawing a new placement needs a real drag; a short one puts it back.
      const p = at(e);
      const short = Math.hypot(p[0] - d.start[0], p[1] - d.start[1]) < 8;
      if (d.kind === 'ends' && d.grabbed === 'draw' && short) {
        host.updateMaskOp(uid, d.index, { from: d.from, to: d.to }, false);
      } else if (d.kind === 'rect' && d.grab.kind === 'draw' && short) {
        host.updateMaskOp(uid, d.index, d.orig, false);
      } else if (d.kind === 'ellipse' && d.grab === 'draw' && short) {
        host.updateMaskOp(uid, d.index, d.orig, false);
      } else {
        host.commit();
      }
    }
  }

  /** A handle of the ellipse tapped twice levels it, or makes it round. */
  function ellipseTap(d: Extract<Drag, { kind: 'ellipse' }>) {
    const now = performance.now();
    const again = tapped?.grab === d.grab && now - tapped.at < 400;
    tapped = again ? null : { grab: d.grab, at: now };
    const next = again ? tapEllipse(d.grab, d.orig) : null;
    if (next) host.updateMaskOp(uid!, d.index, next);
  }

  function penUp(d: Extract<Drag, { kind: 'pen' }>) {
    // A placed point is one undo step, handle and all.
    if (d.grab.kind === 'place' || d.moved) return host.commit();
    // A tap on a side adds a point there.
    if (d.grab.kind === 'side') {
      host.setPenPoints(insertPoint(d.orig, d.grab.i, d.grab.t, rect.w, rect.h));
      host.penPoint = d.grab.i + 1;
    }
  }

  /** Take the stroke being painted off the screen. */
  function dropStroke() {
    show(view.endLive());
    if (!fresh) return;
    fresh = null;
    paint?.getContext('2d')?.clearRect(0, 0, paint.width, paint.height);
  }

  /** The gesture ended without a release (a second finger came down, or the system took it). */
  export function cancel() {
    glass = null;
    if (live) {
      live = null;
      cursor = null;
      dropStroke();
    }
    if (drag && uid) {
      if (drag.kind === 'pen' && (drag.moved || drag.grab.kind === 'place')) host.setPenPoints(drag.orig, false);
      else if ((drag.kind === 'rect' || drag.kind === 'ellipse') && drag.moved) host.updateMaskOp(uid, drag.index, drag.orig, false);
      else if (drag.kind === 'text' && drag.moved) host.updateMaskOp(uid, drag.index, { at: drag.orig.at, width: drag.orig.width }, false);
      else if (drag.kind === 'ends' && drag.moved) host.updateMaskOp(uid, drag.index, { from: drag.from, to: drag.to }, false);
      else if (drag.kind === 'color' && (drag.added || drag.moved)) {
        host.updateMaskOp(uid, drag.index, { color: drag.orig }, false);
        host.colorPin = drag.orig.length ? Math.min(drag.pin, drag.orig.length - 1) : null;
      }
    }
    drag = null;
    redrawGuides();
  }

  /** The cursor for what the mouse would grab here. */
  function hoverAt(p: Pt): string {
    const [w, h] = [rect.w, rect.h];
    if (brushy) return 'none';
    if (looping) return pinAt(p, 10) !== null ? 'pointer' : 'crosshair';
    if (active?.shape === 'color') {
      const on = host.tool.pins && (active.color ?? []).some((c) => Math.hypot(c.at[0] * w - p[0], c.at[1] * h - p[1]) < 10);
      return on ? 'grab' : pinAt(p, 10) !== null ? 'pointer' : 'crosshair';
    }
    if (active?.shape === 'ellipse') {
      const g = grabEllipse(ellipseGeom(active, w, h, room), p, 10);
      if (g !== 'move' && g !== 'draw') return 'grab';
      return pinAt(p, 10) !== null ? 'pointer' : CURSOR[g];
    }
    if (active?.shape === 'path') {
      if (host.penPlacing) {
        const hit = pointAt(active.points, p, w, h, 10);
        return hit === 0 && active.points.length >= 3 ? 'pointer' : hit !== null ? 'grab' : 'crosshair';
      }
      const g = grabPath(active.points, p, w, h, 10, host.penPoint);
      if (g.kind === 'point' || g.kind === 'handle') return 'grab';
      if (pinAt(p, 10) !== null) return 'pointer';
      return g.kind === 'side' ? 'copy' : g.kind === 'move' ? 'move' : 'default';
    }
    const onText = active?.shape === 'text' ? grabText(active, p, 10) : null;
    if (onText === 'wider') return 'ew-resize';
    const handle = isShape(active) ? grabHandle(active, p, w, h, 10) : null;
    if (handle) return CURSOR[handle];
    if (active?.shape === 'rect' && grabRectHandle(active, p, w, h, 10)) return 'grab';
    if (pinAt(p, 10) !== null) return 'pointer';
    if (onText) return 'move';
    if (active?.shape === 'rect') return CURSOR[grabRect(active, p, w, h, 10).kind === 'move' ? 'move' : 'draw'];
    return isShape(active) ? CURSOR[grab(active, p, w, h, 10)] : 'default';
  }

  /** The mouse left the stage. */
  export function leave() {
    if (!live) cursor = null;
  }

  // -------------------------------------------------------------------------
  // The brush under the pointer

  // Size or Hardness moved with no pointer over the photo (a finger on the
  // slider): the brush shows in the middle for a moment.
  let sample = $state(false);
  let last = '';
  $effect(() => {
    const now = `${host.tool.size},${host.tool.hardness}`;
    const first = !last;
    if (now === last) return;
    last = now;
    if (first) return;
    sample = true;
    const t = setTimeout(() => (sample = false), 900);
    return () => clearTimeout(t);
  });
  const ring = $derived(brushy ? (cursor ?? (sample ? { x: stage.w / 2, y: stage.h / 2 } : null)) : null);
  const across = $derived(brushSize * long);
  /** The ring thins inward exactly as the brush fades outward: clear where
   *  the brush is at its full strength. */
  const fade = $derived.by(() => {
    const r = Math.max(0.5, across / 2);
    const edge = Math.max(1, r * (1 - host.tool.hardness));
    const stops = Array.from({ length: 9 }, (_, i) => {
      const d = r - edge + (edge * i) / 8;
      return `rgb(255 255 255 / ${(0.5 * (1 - softEdge(r, d, edge))).toFixed(3)}) ${((100 * d) / r).toFixed(2)}%`;
    });
    return `radial-gradient(closest-side, transparent ${stops[0].split(') ')[1]}, ${stops.join(', ')})`;
  });

  // The magnifier (Magnifier.svelte): what a finger covers, for a small brush
  // and for whatever part of a shape is being placed.
  let glass = $state.raw<{ x: number; y: number; rgb?: [number, number, number]; beside?: boolean } | null>(null);
  const fingered = (e: PointerEvent) => host.tool.magnifier && e.pointerType !== 'mouse';

  function lookBrush() {
    glass = cursor && across <= 36 ? { ...cursor } : null;
  }

  /** Look at what drag `d`, got to `p`, is placing: the handle itself, which a
   *  finger holds from up to a finger's width away. Nothing for a whole shape. */
  function lookAt(e: PointerEvent, d: Drag, p: Pt) {
    if (!fingered(e)) return;
    const [w, h] = [rect.w, rect.h];
    let dots: Pt[] = [];
    if (d.kind === 'ends') {
      if (d.grabbed === 'move') return;
      if (isShape(active) && d.grabbed !== 'edge') dots = [active.from, active.to].map((q) => [q[0] * w, q[1] * h]);
    } else if (d.kind === 'rect') {
      if (d.grab.kind === 'move') return;
      const g = active?.shape === 'rect' ? rectGeom(active, w, h) : null;
      if (g) dots = [...g.corners, g.rotate];
    } else if (d.kind === 'ellipse') {
      if (d.grab === 'move') return;
      const g = active?.shape === 'ellipse' ? ellipseGeom(active, w, h, room) : null;
      if (g) dots = [g.long, g.wide, g.turn];
    } else if (d.kind === 'pen') {
      if (d.grab.kind !== 'point' && d.grab.kind !== 'handle' && d.grab.kind !== 'place') return;
      const q = active?.shape === 'path' ? active.points[d.grab.i] : undefined;
      if (q) dots = d.grab.kind === 'point' ? [anchorPx(q, w, h)] : Object.values(handlesPx(q, w, h) ?? {}) as Pt[];
    }
    const far = (q: Pt) => Math.hypot(q[0] - p[0], q[1] - p[1]);
    const best = dots.sort((a, b) => far(a) - far(b))[0];
    const [x, y] = best && far(best) < 40 ? best : p;
    glass = { x: x + rect.x, y: y + rect.y };
  }

  /** Over the photo in the magnifier: the mask, then the brush or the lines. */
  function inGlass(ctx: CanvasRenderingContext2D) {
    if (!glass || glass.rgb) return;
    if (paint) ctx.drawImage(paint, 0, 0, stage.w, stage.h);
    if (live) {
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(glass.x, glass.y, across / 2, 0, 2 * Math.PI);
      ctx.stroke();
      return;
    }
    bare = true;
    drawGuides(ctx);
    bare = false;
  }

  /** Strokes keep their size to 1/100,000 of the picture, as positions do. */
  const roundSize = (v: number) => Math.max(0.00001, Math.round(v * 100000) / 100000);

  // The stage shows the cursor (the canvases take no events themselves).
  $effect(() => {
    cursorStyle = brushy ? 'none' : hover;
  });

  const CURSOR: Record<Grab, string> = {
    edge: 'grab',
    from: 'grab',
    to: 'grab',
    move: 'move',
    draw: 'crosshair',
  };
</script>

<div class={['painter', { hidden }]} bind:this={root}>
  <canvas bind:this={paint} class="mask" style:transform={moved}></canvas>
  <canvas bind:this={guides} aria-label="Edit the mask"></canvas>
  {#if ring}
    <div
      class={['cursor', { erase: host.tool.tool === 'erase' }]}
      style:left="{ring.x}px"
      style:top="{ring.y}px"
      style:width="{across}px"
      style:height="{across}px"
      style:background={fade}
    ></div>
  {/if}
  <Magnifier
    at={glass}
    {stage}
    from={root?.parentElement}
    paint={inGlass}
    times={glass?.rgb ? 7 : 2.2}
    pixels={!!glass?.rgb}
    color={glass?.rgb ? `rgb(${glass.rgb.join(' ')})` : undefined}
    beside={glass?.beside}
    cross={!brushy}
    rev={host.imageRevision}
  />
</div>

<style>
  /* Covers the stage; the stage takes the gestures and passes them on. */
  .painter {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }

  .hidden {
    visibility: hidden;
  }

  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .mask {
    transform-origin: 0 0;
  }

  .cursor {
    position: absolute;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    outline: 1.25px solid white;
    box-shadow: 0 0 0 2.25px rgb(0 0 0 / 0.45);
  }

  .cursor.erase {
    outline-style: dashed;
  }
</style>
