// What lies on a finished picture and what is in it, as one list: the Canvas
// tab's (CanvasTray, CanvasStage).
//
// A shape or a text is in one place. On the canvas it is an item of the paper:
// whole, over the picture and its border alike, and no step changes it. In the
// photo it is a step: the steps after it change it, and it ends where the photo
// ends. Moved from one to the other it keeps its place and its look.
//
// The two are measured differently: a step by the photo it runs on, before the
// tilts and the crop; an item by the finished picture. `View` is the way from the
// one to the other.
//
// Steps are made, changed and ordered in the app's own list. Here those that are
// neither shape nor text are only names, to show what lies over and under what;
// they never move.

import { inkLeft, letters, type Text } from './letters';
import { boxOf, hits, itemName, turnFill, type Drawing, type Figure, type Item, type Paper, type Rect, type Size, type Words } from './paper';
import type { Pt } from './shapes';
import { invert, mapPoint, mul, type Mat } from './tilt';

export type Thing = Drawing | Words;

/** A step, as this list has it. */
export interface Inside {
  id: string;
  name: string;
  /** The shape or the text it draws; its `off` is the step's. */
  it?: Thing;
  /** A step without one: it does not run, so it is not shown. */
  off?: boolean;
  /** It has a mask or an opacity, which only a step can have. */
  masked?: boolean;
}

export interface Layers {
  paper: Paper;
  /** In the order they run: the last is on top. */
  steps: Inside[];
}

/** From a picture to another made of it, each in its own pixels. */
export interface View {
  from: Size;
  to: Size;
  m: Mat;
}

/** From the photo the steps run on to the finished picture: tilted by `tilt`, cut
 *  to `crop` (both in the photo's pixels), and as large as `to`. */
export function viewOf(photo: Size, tilt: Mat, crop: Rect, to: Size): View {
  const [kx, ky] = [to.w / crop.w, to.h / crop.h];
  return { from: photo, to, m: mul([[kx, 0, -crop.x * kx], [0, ky, -crop.y * ky], [0, 0, 1]], tilt) };
}

/** The way back; null when there is none. */
export function backOf(v: View): View | null {
  const m = invert(v.m);
  return m && { from: v.to, to: v.from, m };
}

const round = (v: number, n = 1e6) => Math.round(v * n) / n + 0;
/** The engine takes places a little outside the picture, not far. */
const near = (v: number) => round(Math.min(4.9, Math.max(-3.9, v)));

/**
 * A thing as it lies on the other picture. A shape is moved, enlarged and turned
 * as its middle is, a drawn one point by point; words stay upright, as they do
 * wherever a photo is tilted. So a perspective moves things, and does not skew them.
 */
export function carried<T extends Thing>(it: T, v: View): T {
  const [long, was] = [Math.max(v.to.w, v.to.h), Math.max(v.from.w, v.from.h)];
  const box = boxOf(it, v.from, it.kind === 'text' ? letters.near(it)?.height : undefined);
  const mid: Pt = [box.x + box.w / 2, box.y + box.h / 2];
  const go = (x: number, y: number) => mapPoint(v.m, x, y);
  const at = go(...mid);
  // How a pixel to the right, and one down, move there.
  const [a, b] = [go(mid[0] + 1, mid[1]), go(mid[0], mid[1] + 1)].map((p) => [p[0] - at[0], p[1] - at[1]]);
  const k = Math.sqrt(Math.abs(a[0] * b[1] - a[1] * b[0]));
  const s = (k * was) / long;
  if (it.kind === 'text') {
    const place = [(at[0] - (box.w * k) / 2) / v.to.w, (at[1] - (box.h * k) / 2) / v.to.h];
    return { ...it, at: place.map(near) as Pt, size: round(it.size * s), width: round(it.width * s) };
  }
  const line = it.line ? { line: round(Math.min(1, it.line * s)) } : {};
  const by = (Math.atan2(a[1] - b[0], a[0] + b[1]) * 180) / Math.PI;
  if (it.shape === 'path') {
    const points = it.points.map((p) => p.flatMap((_, i) => (i % 2 ? [] : go(p[i] * v.from.w, p[i + 1] * v.from.h).map((q, j) => near(q / (j ? v.to.h : v.to.w))))));
    return turnFill<Drawing>({ ...it, ...line, points }, by) as T;
  }
  const { angle: turned = 0, ...rest } = it;
  const angle = round(((((turned + by) % 360) + 540) % 360) - 180, 100);
  const size = it.size.map((n) => round(Math.min(4, n * s))) as Pt;
  return turnFill<Drawing>({ ...rest, ...line, center: [near(at[0] / v.to.w), near(at[1] / v.to.h)], size, ...(angle ? { angle } : {}) } as Drawing, by) as T;
}

// ---------------------------------------------------------------------------
// Where a thing is. A key names a row: an item by its place in the paper's list,
// a step by its id.

const IN = 'in:';
export const itemKey = (i: number): string => String(i);
export const stepKey = (id: string): string => IN + id;
export const isInside = (key: string): boolean => key.startsWith(IN);
/** The step's id, of a key that is a step's. */
export const idOf = (key: string): string => key.slice(IN.length);

export function thingAt(l: Layers, key: string | null): Thing | null {
  if (key === null) return null;
  if (isInside(key)) return l.steps.find((s) => stepKey(s.id) === key)?.it ?? null;
  const it = l.paper.item?.[Number(key)];
  return it && it.kind !== 'photo' ? it : null;
}

/** The same with a thing changed; without it, taken out. */
export function changed(l: Layers, key: string, it: Thing | null): Layers {
  if (isInside(key)) return { ...l, steps: l.steps.flatMap((s) => (stepKey(s.id) !== key ? [s] : it ? [{ ...s, name: '', it }] : [])) };
  return { ...l, paper: { ...l.paper, item: (l.paper.item ?? []).flatMap((was, i): Item[] => (itemKey(i) !== key ? [was] : it ? [it] : [])) } };
}

/** A place: in the photo or on the canvas, `at` in that list from its bottom, as
 *  it is without the thing that goes there. */
export interface Spot {
  inside: boolean;
  at: number;
}

/** Just over the photo, or the last thing done in it: moved there, it looks the same. */
export function overPhoto(l: Layers, inside: boolean): Spot {
  return { inside, at: inside ? l.steps.length : (l.paper.item ?? []).findIndex((i) => i.kind === 'photo') + 1 };
}

/** Move a row to `to`; as a step it gets the id `id`, unless it is one. The
 *  photo's own row moves too, on the canvas alone. */
export function put(l: Layers, key: string, to: Spot, view: View | null, id: string): { layers: Layers; key: string } {
  const was = isInside(key);
  const step = was ? l.steps.find((s) => stepKey(s.id) === key) : undefined;
  const it = was ? step?.it : l.paper.item?.[Number(key)];
  if (!it || (it.kind === 'photo' && to.inside)) return { layers: l, key };
  const way = view && (to.inside ? backOf(view) : view);
  const moved = was === to.inside || it.kind === 'photo' ? it : way && carried(it, way);
  if (!moved) return { layers: l, key };
  const steps = l.steps.filter((s) => s !== step);
  const item = was ? [...(l.paper.item ?? [])] : (l.paper.item ?? []).filter((_, i) => itemKey(i) !== key);
  if (to.inside) steps.splice(to.at, 0, step ?? { id, name: '', it: moved as Thing });
  else item.splice(to.at, 0, moved);
  return { layers: { paper: { ...l.paper, item }, steps }, key: to.inside ? stepKey(step?.id ?? id) : itemKey(to.at) };
}

/** Another of a thing, over it and a little aside. Returns its key too. */
export function copied(l: Layers, key: string, id: string): { layers: Layers; key: string } {
  const it = thingAt(l, key);
  if (!it) return { layers: l, key };
  const aside = (p: number[]) => p.map((v) => near(v + 0.03));
  const copy: Thing = it.kind === 'text' ? { ...it, at: aside(it.at) as Pt } : it.shape === 'path' ? { ...it, points: it.points.map(aside) } : { ...it, center: aside(it.center) as Pt };
  if (isInside(key)) {
    const steps = [...l.steps];
    steps.splice(steps.findIndex((s) => stepKey(s.id) === key) + 1, 0, { id, name: '', it: copy });
    return { layers: { ...l, steps }, key: stepKey(id) };
  }
  const at = Number(key) + 1;
  const item = [...(l.paper.item ?? [])];
  item.splice(at, 0, copy);
  return { layers: { ...l, paper: { ...l.paper, item } }, key: itemKey(at) };
}

/**
 * The steps as rows, in the order they run: a shape or a text by itself, the others
 * in runs. A run also breaks after the step `cut`: while a row is dragged, where it was
 * stays a place to put it back.
 */
export function runsOf(steps: Inside[], cut?: string): Inside[][] {
  const runs: Inside[][] = [];
  for (const s of steps) {
    const last = runs.at(-1);
    if (!last || s.it || last[0].it || last.at(-1)!.id === cut) runs.push([s]);
    else last.push(s);
  }
  return runs;
}

/** What a run of other steps is called: the first by its name. Null when none
 *  of them runs. */
export function runName(run: Inside[]): string | null {
  const on = run.filter((s) => !s.off).map((s) => s.name);
  return on.length < 3 ? on.join(' and ') || null : `${on[0]} and ${on.length - 1} more`;
}

/** What a step is called for what it draws: a text by its words, a shape by its
 *  kind. None for other steps. */
export function thingName(s: Pick<StepLike, 'text' | 'shape'>): string | undefined {
  return s.text ? itemName({ kind: 'text', ...s.text }) : s.shape ? itemName({ kind: 'shape', ...s.shape }) : undefined;
}

/** The topmost thing at `q`, on the finished picture as large as `at`. The photo
 *  hides what is under it, unless it is `lifted` off, and shows what is in it only
 *  where it is. `view` null: nothing in it can be picked. */
export function thingUnder(l: Layers, view: View | null, q: Pt, at: Size, slack: number, lifted = false): string | null {
  const onIt = !lifted && q[0] > 0 && q[1] > 0 && q[0] < at.w && q[1] < at.h;
  const hit = (it: Thing) => {
    if (it.off) return false;
    const drawn = it.kind === 'text' ? letters.near(it) : null;
    if (!hits(it, q, at, slack, drawn?.height)) return false;
    if (it.kind !== 'text' || !drawn) return true;
    // The words, and not the empty ends of their box.
    const em = it.size * Math.max(at.w, at.h);
    const x = q[0] - it.at[0] * at.w - drawn.dx * em;
    return x > (inkLeft(drawn) - 0.3) * em - slack / 3 && x < drawn.width * em + slack / 3;
  };
  const items = l.paper.item ?? [];
  const photo = items.findIndex((i) => i.kind === 'photo');
  const on = (from: number, to: number) => {
    for (let i = to - 1; i >= from; i--) {
      const it = items[i];
      if (it.kind !== 'photo' && hit(it)) return itemKey(i);
    }
    return null;
  };
  const over = on(photo + 1, items.length);
  if (over !== null) return over;
  if (!onIt) return on(0, Math.max(0, photo));
  const inside = view && [...l.steps].reverse().find((s) => s.it && !s.it.off && hit(carried(s.it, view)));
  return inside ? stepKey(inside.id) : null;
}

/** Whether it reaches past the edges of a picture of this size. */
export function hangs(it: Thing, s: Size): boolean {
  const b = boxOf(it, s, it.kind === 'text' ? letters.near(it)?.height : undefined);
  const m = 0.003 * Math.max(s.w, s.h);
  return b.x < -m || b.y < -m || b.x + b.w > s.w + m || b.y + b.h > s.h + m;
}

// ---------------------------------------------------------------------------
// An app's steps as this list has them, and back.

/** What it needs of an app's step. */
export interface StepLike {
  uid: string;
  effect: string;
  enabled: boolean;
  params: Record<string, string>;
  mask?: unknown;
  group?: string;
  text?: Text & { color: string };
  shape?: Figure;
}

export function insideOf<S extends StepLike>(steps: S[], runs: (s: S) => boolean, name: (s: S) => string): Inside[] {
  return steps.map((s) => {
    const off = s.enabled ? {} : { off: true };
    const it: Thing | null = s.text ? { kind: 'text', ...s.text, ...off } : s.shape ? { kind: 'shape', ...s.shape, ...off } : null;
    if (!it) return { id: s.uid, name: name(s), off: !runs(s) };
    const opacity = s.params.opacity;
    return { id: s.uid, name: '', it, masked: !!s.mask || (opacity !== undefined && Number(opacity) !== 1) };
  });
}

/**
 * The app's steps as the list has them now. `seen` holds every step there was since
 * the list was opened, so one that comes back is what it was; `fresh` makes a new one.
 */
export function stepsFrom<S extends StepLike>(inside: Inside[], seen: Map<string, S>, fresh: (uid: string, effect: string) => S): S[] {
  const steps = inside.map(({ id, it }) => {
    const was = seen.get(id);
    if (!it) return was!;
    const { kind, off, ...rest } = it;
    const step: S = { ...(was ?? fresh(id, kind)), enabled: !off, [kind]: rest };
    seen.set(id, step);
    return step;
  });
  // A group's steps stay together: one put among them joins, one taken away leaves.
  return steps.map((s, i) => {
    if (!inside[i].it) return s;
    const [a, b] = [steps[i - 1]?.group, steps[i + 1]?.group];
    const group = a && a === b ? a : s.group;
    const apart = group && group !== a && group !== b && steps.some((o) => o !== s && o.group === group);
    if (group === s.group && !apart) return s;
    const { group: _g, ...rest } = s;
    return (apart ? rest : { ...rest, group }) as S;
  });
}
