// A canvas's border and items, drawn on the page as the engine draws them
// (paper.rs): the same outlines, gradients and letters, at the screen's size.

import { UNITS, letters, type Text } from './letters';
import { ellipseOutline, pathOutline, rectOutline } from './maskdraw';
import { paperRect, type Drawing, type Item, type Paper, type Rect, type Words } from './paper';

/** Letters as shapes the browser keeps, by their path. */
const paths = new Map<string, Path2D>();
function pathOf(d: string): Path2D {
  let p = paths.get(d);
  if (!p) {
    if (paths.size > 200) paths.clear();
    paths.set(d, (p = new Path2D(d)));
  }
  return p;
}

/** The last letters each text had, by whoever draws it: they stay until the
 *  ones asked for come, so typing does not flicker. */
export type Last = Map<unknown, { path: string; height: number }>;

/** A text's letters: those it has now, or the last ones. */
export function lettersFor(t: Text, who: unknown, last: Last): { path: string; height: number } | null {
  const now = letters.of(t)?.sketch;
  if (now) last.set(who, now);
  return now ?? last.get(who) ?? null;
}

/** Fill a text on a picture that lies at `on`. */
export function drawText(ctx: CanvasRenderingContext2D, t: Text, path: string, on: Rect, color: string): void {
  const s = (t.size * Math.max(on.w, on.h)) / UNITS;
  ctx.save();
  ctx.translate(on.x + t.at[0] * on.w, on.y + t.at[1] * on.h);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.fill(pathOf(path));
  ctx.restore();
}

function drawShape(ctx: CanvasRenderingContext2D, it: Drawing, on: Rect): void {
  const line = it.shape === 'path' ? pathOutline(it.points, on) : it.shape === 'rect' ? rectOutline(it, on) : ellipseOutline(it, on);
  if (line.length < 2) return;
  ctx.beginPath();
  line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (it.fill) {
    ctx.fillStyle = it.fill;
    if (it.fill_to) {
      const [xs, ys] = [line.map((p) => p[0]), line.map((p) => p[1])];
      const [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      const a = ((it.turn ?? 0) * Math.PI) / 180;
      const [dx, dy] = [-Math.sin(a), Math.cos(a)];
      const half = ((x1 - x0) * Math.abs(dx) + (y1 - y0) * Math.abs(dy)) / 2;
      const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
      const g = ctx.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half);
      g.addColorStop(0, it.fill);
      g.addColorStop(1, it.fill_to);
      ctx.fillStyle = g;
    }
    ctx.fill();
  }
  if (it.line && it.line_color) {
    ctx.strokeStyle = it.line_color;
    ctx.lineWidth = it.line * Math.max(on.w, on.h);
    ctx.lineJoin = it.shape === 'rect' ? 'miter' : 'round';
    ctx.stroke();
  }
}

/** Which of them are under the picture, and which over it, from the bottom up. */
export function layers(items: Item[] = []): { under: (Drawing | Words)[]; over: (Drawing | Words)[] } {
  const at = items.findIndex((i) => i.kind === 'photo');
  const some = (list: Item[]) => list.filter((i): i is Drawing | Words => i.kind !== 'photo' && !i.off);
  return { under: some(items.slice(0, Math.max(0, at))), over: some(items.slice(at + 1)) };
}

/** Draw one side of the picture, which lies at `on`: the paper itself and what
 *  is under the picture, or what is over it. All of it stays on the paper. */
export function drawPaper(ctx: CanvasRenderingContext2D, p: Paper, on: Rect, side: 'under' | 'over', last: Last): void {
  const r = paperRect(p.border, on);
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  if (side === 'under') {
    // Where there is no border it stays a little under the picture, whose soft
    // edge would show it as a hairline.
    const [l, t, rr, b] = p.border.map((v) => (v ? 0 : 1));
    ctx.fillStyle = p.color;
    ctx.fillRect(r.x + l, r.y + t, r.w - l - rr, r.h - t - b);
  }
  const items = p.item ?? [];
  for (const it of layers(items)[side]) {
    if (it.kind === 'shape') drawShape(ctx, it, on);
    else {
      const l = lettersFor(it, items.indexOf(it), last);
      if (l) drawText(ctx, it, l.path, on, it.color);
    }
  }
  ctx.restore();
}
