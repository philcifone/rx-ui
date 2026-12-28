// Dragging the rows of the edited list: to another place, onto a step to group
// the two, into a group and out of it. The rules are dragorder.ts; this is the
// hand: a hold, the row under the finger, the scroll at the edges.
//
// - A finger holds a row a moment and it lifts. Moving before that is a scroll,
//   which the browser does as anywhere. Its `.grip` is no
//   different: it lies where a thumb scrolls. A mouse drags from anywhere on
//   the row, and from the grip at once.
// - A copy of the row follows the finger; the row itself stays in the list as
//   the gap where it would land. Every place it passes is shown (`show`), so
//   the picture can follow; only letting go is a change to undo (`drop`).
// - Resting over the middle of a step or a group's header lights it, and
//   letting go then groups them.
// - The list can open under a finger already down: `liftInto`, on a card's
//   header, is held, turns the edited list on, and the row is in the hand.
// - Escape, a touch the system takes away, or leaving the app puts everything back.
//
// The list is an element with a `[data-drag="step:ID"]` for each loose step, a
// `[data-drag="group:ID"]` for each group with a `.ghead` in it, and in that
// its steps', as `step:ID` again. depth.css has the looks: .drag-ghost, the
// copy; .drag-gap, for the app to set on the row being dragged; .drag-over, on
// what it is held over.
import { flushSync } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import { CrossWait } from './crosswait';
import { append, arrange, next, under, type Block, type Held, type Ordered, type Place, type Span } from './dragorder';
import { EdgeScroll } from './edgescroll';
import { ifLost } from './letgo';

export type { Held } from './dragorder';

/** How long a finger holds a row before it lifts. */
export const LIFT_MS = 200;
/** How long it holds a card before the edited list opens with it: longer, as
 *  that changes the whole panel. */
export const CARD_MS = 300;
/** How long the row rests on another before they group. */
const REST_MS = 400;
/** Moving this much is not resting; nor, before the lift, holding. */
const STILL = 6;
const SLOP = 10;
/** A mouse moves this far before a press is a drag, not a click. */
const CLICK = 5;

/** What is being dragged, and what letting go now groups it with. */
export interface Dragging extends Held {
  over: Held | null;
}

export interface RowsHost<T extends Ordered> {
  steps(): T[];
  /** A setlist's group: nothing goes in or comes out. */
  locked(group: string): boolean;
  /** The drag began: remember the groups, to put them back. */
  onlift(): void;
  /** For the list to draw; null when it is over. */
  onstate(s: Dragging | null): void;
  /** The list in this order for now, the groups those of the start. */
  show(steps: T[]): void;
  /** Let go: this order for good, in history, with `join`'s two steps (they are
   *  together already) made a group. Not called when nothing changed. */
  drop(steps: T[], join?: [string, string]): void;
  /** What letting go over this step does: "Group with Echo". A group says it
   *  by lighting up whole. */
  label(step: string): string;
  /** Held on a card and let go without moving (see liftInto). */
  onstill?(held: Held): void;
  /** Bars over the list's scrolling pane, at its top and foot. */
  bars?(): { above?: Element | null; below?: Element | null };
}

/** Presses inside these are theirs. */
const NOT = '.rename, .rename-field';

/** A finger (or a mouse) already down, handed to the list that just opened. */
interface Carried {
  id: number;
  held: Held;
  from: HTMLElement;
  x: number;
  y: number;
  touch: boolean;
  /** How far down the card's header it is. */
  into: number;
}
/** The lists on the page, by what takes a carried row. */
const lists = new Set<(c: Carried) => void>();

/**
 * For a card's header: held, `begin` turns the edited list on, and the card's
 * row is lifted there, under the same finger. Presses in `ignore` are left alone.
 */
export function liftInto(held: Held, begin: () => void, ignore?: string): Attachment<HTMLElement> {
  return (node) => {
    let at: Carried | null = null;
    let timer = 0;
    let heard = () => {};
    const stop = () => {
      clearTimeout(timer);
      heard();
      at = null;
      node.classList.remove('pressing');
    };
    const down = (e: PointerEvent) => {
      const from = e.target as HTMLElement;
      if (e.button !== 0 || !e.isPrimary || (ignore && from.closest(ignore))) return;
      stop();
      at = { id: e.pointerId, held, from, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', into: e.clientY - node.getBoundingClientRect().top };
      node.classList.add('pressing');
      heard = ifLost(stop);
      timer = window.setTimeout(() => {
        const c = at!;
        stop();
        begin();
        flushSync(); // the list is there now
        [...lists].at(-1)?.(c);
      }, CARD_MS);
    };
    const move = (e: PointerEvent) => {
      if (at && e.pointerId === at.id && Math.hypot(e.clientX - at.x, e.clientY - at.y) > SLOP) stop();
    };
    const menu = (e: Event) => at && e.preventDefault();
    // As in dragRows: a touch's moves can be cancelled only if this was here
    // when it began.
    const still = () => {};
    node.addEventListener('pointerdown', down);
    node.addEventListener('pointermove', move);
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) node.addEventListener(n, stop);
    node.addEventListener('contextmenu', menu);
    node.addEventListener('touchmove', still, { passive: false });
    return () => {
      stop();
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointermove', move);
      for (const n of ['pointerup', 'pointercancel', 'pointerleave']) node.removeEventListener(n, stop);
      node.removeEventListener('contextmenu', menu);
      node.removeEventListener('touchmove', still);
    };
  };
}

/** For the list's element: `{@attach dragRows(host)}`. */
export function dragRows<T extends Ordered>(host: RowsHost<T>): Attachment<HTMLElement> {
  return (list) => {
    /** A press that may become a drag. */
    let press: { id: number; held: Held; from: HTMLElement; x: number; y: number; touch: boolean; timer: number } | null = null;
    let live: {
      held: Held;
      /** The finger, and where on the row it holds it. */
      y: number;
      grip: number;
      tall: number;
      ghost: HTMLElement;
      pill: HTMLElement;
      start: T[];
      /** Where the row was, by its group, for "Add to" to be said of others. */
      home: string | undefined;
      rest: { on: Held; y: number; since: number } | null;
      lit: Held | null;
      /** Where it was lifted, until it has moved: no scrolling at the edges. */
      from: number | null;
      raf: number;
    } | null = null;
    let landing: (() => void) | null = null;
    let heard = () => {};
    const edge = new EdgeScroll();
    const cross = new CrossWait();
    /** Over a group's edge, not yet for long enough: the list keeps still. */
    let waiting = false;
    const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const same = (a: Held | null | undefined, b: Held | null | undefined) => a?.id === b?.id && a?.kind === b?.kind;
    const find = (h: Held) => [...list.querySelectorAll<HTMLElement>('[data-drag]')].find((e) => e.dataset.drag === `${h.kind}:${h.id}`);

    // -- Where things are ----------------------------------------------------

    /** Its place in the list as laid out: not on screen, where a row that is
     *  still sliding to its place is somewhere else. */
    function span(el: HTMLElement): Span {
      let top = 0;
      for (let e: HTMLElement | null = el; e && e !== list; e = e.offsetParent as HTMLElement | null) {
        if (!list.contains(e)) {
          top -= list.offsetTop; // the list itself is not positioned
          break;
        }
        top += e.offsetTop;
      }
      return { top, bottom: top + el.offsetHeight };
    }

    function blocks(): Block[] {
      const rows = (el: Element) => ([...el.children] as HTMLElement[]).filter((e) => e.dataset.drag);
      return rows(list).map((el) => {
        const id = el.dataset.drag!.slice(el.dataset.drag!.indexOf(':') + 1);
        if (el.dataset.drag!.startsWith('step:')) return { kind: 'step', id, ...span(el) };
        const inside = [...el.querySelectorAll<HTMLElement>('[data-drag^="step:"]')];
        const head = el.querySelector<HTMLElement>('.ghead');
        return {
          kind: 'group',
          id,
          locked: host.locked(id),
          ...span(el),
          head: head ? span(head) : span(el),
          steps: inside.map((s) => ({ id: s.dataset.drag!.slice(5), ...span(s) })),
        };
      });
    }

    // -- The press -----------------------------------------------------------

    function down(e: PointerEvent) {
      if (e.button !== 0 || !e.isPrimary || live) return;
      const from = e.target as HTMLElement;
      if (from.closest(NOT)) return;
      const el = from.closest<HTMLElement>('[data-drag]');
      if (!el || !list.contains(el)) return;
      const [kind, id] = [el.dataset.drag!.split(':')[0] as Held['kind'], el.dataset.drag!.replace(/^\w+:/, '')];
      // Of a group, its header alone.
      if (kind === 'group' && !from.closest('.ghead')) return;
      landing?.();
      drop();
      const touch = e.pointerType !== 'mouse';
      hold({ id: e.pointerId, held: { kind, id }, from, x: e.clientX, y: e.clientY, touch });
      if (touch) press!.timer = window.setTimeout(lift, LIFT_MS);
      else if (from.closest('.grip')) {
        e.preventDefault();
        lift();
      }
    }

    /** Follow this finger or mouse from here on. */
    function hold(p: Omit<Carried, 'into'>) {
      press = { ...p, timer: 0 };
      const { from, touch } = press;
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', lost);
      heard = ifLost(back);
      if (touch) {
        // On what was touched, not the list: a row that goes into a group is
        // made again there, and a touch keeps to the element it began on, also
        // once that has left the page.
        from.addEventListener('touchmove', finger, { passive: false });
        from.addEventListener('touchend', fingerUp);
        from.addEventListener('touchcancel', back);
      }
    }

    /**
     * A card held elsewhere is this list's row now. The list is scrolled to put
     * the row under the finger, with room added at its top or foot when it
     * cannot scroll that far, so nothing has moved until the finger does.
     */
    function take(c: Carried) {
      const el = find(c.held);
      if (!el || live) return;
      hold(c);
      const want = c.y - Math.min(Math.max(c.into, 8), el.offsetHeight - 8);
      const off = () => want - el.getBoundingClientRect().top;
      const pane = scroller();
      if (pane) pane.scrollTop -= off();
      const d = off();
      if (d > 0.5) list.style.paddingTop = `${parseFloat(getComputedStyle(list).paddingTop) + d}px`;
      else if (d < -0.5) {
        list.style.paddingBottom = `${parseFloat(getComputedStyle(list).paddingBottom) - d}px`;
        if (pane) pane.scrollTop -= d;
      }
      lift();
      if (live) carried = true;
    }
    let carried = false;

    /** Take the added room away, sliding; `land` is measured with it gone. */
    function close(land: () => void) {
      const { paddingTop, paddingBottom } = list.style;
      if (!paddingTop && !paddingBottom) return land();
      const pane = scroller();
      const was = pane?.scrollTop ?? 0;
      list.style.paddingTop = list.style.paddingBottom = '';
      land();
      if (calm()) return;
      Object.assign(list.style, { paddingTop, paddingBottom });
      if (pane) pane.scrollTop = was;
      void list.offsetHeight;
      list.style.transition = 'padding 0.18s cubic-bezier(0.32, 0.72, 0, 1)';
      list.style.paddingTop = list.style.paddingBottom = '';
      setTimeout(() => (list.style.transition = ''), 200);
    }

    /** No longer pressing: let go of the window and of what was touched. */
    function drop() {
      if (!press) return;
      clearTimeout(press.timer);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', lost);
      heard();
      press.from.removeEventListener('touchmove', finger);
      press.from.removeEventListener('touchend', fingerUp);
      press.from.removeEventListener('touchcancel', back);
      press = null;
    }

    function move(e: PointerEvent) {
      if (!press || e.pointerId !== press.id) return;
      const far = Math.hypot(e.clientX - press.x, e.clientY - press.y);
      if (!live) {
        if (press.touch) {
          if (far > SLOP) drop(); // a scroll
          return;
        }
        if (!(e.buttons & 1)) return drop();
        if (far <= CLICK) return;
        lift();
      }
      if (press.touch || !live) return; // a finger is followed by its touches
      // Moving with no button down: the release never reached the page.
      if (!(e.buttons & 1)) back();
      else live.y = e.clientY;
    }

    function up(e: PointerEvent) {
      if (!press || e.pointerId !== press.id) return;
      if (!live) return drop();
      if (press.touch) return; // its touchend
      eatClick();
      live.y = e.clientY;
      release();
    }

    /** The click that ends a drag does not select the row. It can come a little
     *  after the release (WebKit), but before any other press. */
    function eatClick() {
      const eat = (c: Event) => (c.preventDefault(), c.stopPropagation(), done());
      const done = () => {
        clearTimeout(timer);
        window.removeEventListener('click', eat, true);
        window.removeEventListener('pointerdown', done, true);
      };
      const timer = setTimeout(done, 300);
      window.addEventListener('click', eat, true);
      window.addEventListener('pointerdown', done, true);
    }

    /** The browser took the touch, to scroll. Once lifted, a touch carries on
     *  by its touch events. */
    function lost(e: PointerEvent) {
      if (press && e.pointerId === press.id && !(live && press.touch)) back();
    }

    function finger(e: TouchEvent) {
      if (!live) return;
      if (e.cancelable) e.preventDefault();
      const t = e.targetTouches[0];
      if (t) live.y = t.clientY;
    }
    function fingerUp(e: TouchEvent) {
      if (!live) return;
      if (e.cancelable) e.preventDefault(); // no click
      release();
    }

    // -- The drag ------------------------------------------------------------

    function lift() {
      const el = press && find(press.held);
      if (!press || !el) return drop();
      const r = el.getBoundingClientRect();
      const ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      ghost.setAttribute('aria-hidden', 'true');
      ghost.inert = true;
      const copy = el.cloneNode(true) as HTMLElement;
      for (const n of [copy, ...copy.querySelectorAll<HTMLElement>('[data-drag], [data-uid]')]) {
        delete n.dataset.drag;
        delete n.dataset.uid;
      }
      const pill = document.createElement('span');
      pill.className = 'drag-pill';
      ghost.append(copy, pill);
      ghost.style.cssText = `left:${r.left}px; top:0; width:${r.width}px; transform:translateY(${r.top}px)`;
      document.body.append(ghost);
      const steps = host.steps();
      live = {
        held: press.held,
        y: press.y,
        grip: press.y - r.top,
        tall: r.height,
        ghost,
        pill,
        start: steps,
        home: press.held.kind === 'step' ? steps.find((s) => s.uid === press!.held.id)?.group : undefined,
        rest: null,
        lit: null,
        from: press.y,
        raf: 0,
      };
      edge.reset();
      cross.reset();
      waiting = false;
      window.addEventListener('keydown', key, true);
      host.onlift();
      tell();
      void ghost.offsetHeight; // drawn in place first, so it is seen to rise
      ghost.classList.add('up');
      live.raf = requestAnimationFrame(frame);
    }

    /** Escape puts it back; no other key changes the list meanwhile. */
    function key(e: KeyboardEvent) {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') back();
    }

    /** The group it is in now, when that is not where it came from. */
    function joined(): Held | null {
      const g = live!.held.kind === 'step' ? host.steps().find((s) => s.uid === live!.held.id)?.group : undefined;
      return g && g !== live!.home ? { kind: 'group', id: g } : null;
    }

    let told: Held | null = null;
    function tell() {
      if (!live) return;
      const over = live.lit ?? joined();
      host.onstate({ ...live.held, over });
      const step = over?.kind === 'step' ? over.id : null;
      if (step && !same(over, told)) live.pill.textContent = host.label(step);
      live.ghost.classList.toggle('on', !!step);
      // Smaller over what it goes onto, whose light shows around it.
      live.ghost.classList.toggle('lit', !!live.lit);
      told = over;
    }

    /** Move the gap to where the row is held; what it rests over then. */
    function follow(): Held | undefined {
      for (let n = 0; live; n++) {
        const top = live.y - live.grip - list.getBoundingClientRect().top;
        const was = blocks();
        const { to, over, past } = next(was, live.held, { top, bottom: top + live.tall });
        waiting = past !== undefined && !cross.may(`${to?.group} ${to?.at}`, past, edge.moving);
        if (past === undefined) cross.reset();
        if (!to || waiting || n > 100) return over;
        show(to);
        if (past !== undefined) edge.reset();
      }
    }
    function show(to: Place) {
      if (!live) return;
      host.show(arrange(host.steps(), live.held, to));
      live.lit = live.rest = null;
      tell();
      flushSync();
    }

    function frame() {
      if (!live) return;
      if (!find(live.held)) return back(); // gone from under us
      const pane = scroller();
      const { above, below } = host.bars?.() ?? {};
      const y = live.y - live.grip + Math.min(live.tall, 48) / 2;
      const from = above?.getBoundingClientRect().bottom;
      const to = below?.getBoundingClientRect().top;
      if (live.from !== null && Math.abs(live.y - live.from) > STILL) live.from = null;
      if (pane && live.from === null && !waiting) edge.step(pane, y, { top: from, bottom: to });
      const over = follow();
      if (!live) return;

      // Resting: over the same row, and still.
      const top = live.y - live.grip;
      const { rest, lit } = live;
      if (!over) live.rest = null;
      else if (!rest || !same(rest.on, over) || Math.abs(live.y - rest.y) > STILL) live.rest = { on: over, y: live.y, since: performance.now() };
      const now = live.rest && performance.now() - live.rest.since >= REST_MS ? live.rest.on : null;
      // Once lit it stays so until the row leaves the middle.
      const light = now ?? (over && same(lit, over) ? lit : null);
      if (!same(light, lit)) {
        live.lit = light;
        tell();
      }

      live.ghost.style.transform = `translateY(${top}px)`;
      live.raf = requestAnimationFrame(frame);
    }

    const scroller = () => {
      for (let e = list.parentElement; e; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
      return null;
    };

    /** Let go: what is lit is grouped with, else it stays in its gap. */
    function release() {
      if (!live) return;
      follow(); // a quick flick ends before the next frame
      const { held, lit, start, from } = live;
      const still = carried && from !== null && Math.abs(live.y - from) <= STILL;
      let steps = host.steps();
      let join: [string, string] | undefined;
      if (lit?.kind === 'step') {
        steps = under(steps, held.id, lit.id);
        join = [lit.id, held.id];
      } else if (lit) steps = append(steps, held.id, lit.id);
      const changed = join || steps.length !== start.length || steps.some((s, i) => s.uid !== start[i].uid || s.group !== start[i].group);
      end(() => {
        if (changed) host.drop(steps, join);
        else if (still) host.onstill?.(held);
      });
    }

    /** Everything as it was when it was lifted. */
    function back() {
      if (!live) return drop();
      const { start } = live;
      end(() => host.show(start));
    }

    function end(settle: () => void) {
      if (!live) return;
      const { ghost, raf, held } = live;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', key, true);
      drop();
      live = null;
      told = null;
      carried = false;
      // Lights out; the row still a gap until the copy is down on it.
      host.onstate({ ...held, over: null });
      settle();
      flushSync();
      let timer = 0;
      const land = () => {
        clearTimeout(timer);
        landing = null;
        ghost.remove();
        host.onstate(null);
      };
      landing = land;
      const el = find(held);
      let top = 0;
      close(() => (top = el ? span(el).top + list.getBoundingClientRect().top : 0));
      if (!el || calm()) return land();
      const left = el.getBoundingClientRect().left;
      ghost.classList.remove('up', 'on', 'lit');
      ghost.classList.add('down');
      ghost.style.transform = `translate(${left - parseFloat(ghost.style.left)}px, ${top}px)`;
      timer = window.setTimeout(land, 180);
    }

    // The system's menu on a long press, and iOS's callout.
    const menu = (e: Event) => {
      if (live || press?.touch) e.preventDefault();
    };
    // There from the start: a browser decides as a touch begins whether its
    // moves can be cancelled (see `finger`, which does it).
    const still = () => {};

    lists.add(take);
    list.addEventListener('pointerdown', down);
    list.addEventListener('contextmenu', menu);
    list.addEventListener('touchmove', still, { passive: false });
    return () => {
      back();
      landing?.();
      lists.delete(take);
      list.removeEventListener('pointerdown', down);
      list.removeEventListener('contextmenu', menu);
      list.removeEventListener('touchmove', still);
    };
  };
}
